import { executeQuery } from "./connection";
import { ResultSetHeader, RowDataPacket } from "mysql2";
import { Ticket, TicketType } from "@/types/types";

// ============================================================================
// Admin ticket tracker (ltc_tickets) — migration 006
//
// Every write is a single UPDATE that touches only the columns the request
// changed, so a UI click never overwrites fields the ticket-support-agent
// wrote (agent_notes, agent_commit) through scripts/tickets-cli.mjs.
// ============================================================================

export const TICKET_STAGES = ["in_progress", "completed", "reviewed"] as const;
export type TicketStageField = (typeof TICKET_STAGES)[number];

export type TicketPatch = {
  ticket_name?: string;
  ticket_body?: string;
  ticket_type?: TicketType;
  ready_to_implement?: boolean;
  in_progress?: boolean;
  completed?: boolean;
  reviewed?: boolean;
  archived?: boolean;
};

export type TicketUpdateResult =
  | { status: "ok"; ticket: Ticket }
  | { status: "not_found" }
  | { status: "conflict"; message: string };

interface TicketRow extends RowDataPacket {
  id: number;
  ticket_name: string;
  ticket_body: string;
  ticket_type: TicketType;
  ready_to_implement: number;
  in_progress: number;
  completed: number;
  reviewed: number;
  archived: number;
  created_on: string;
  created_by: string;
  ready_on: string | null;
  completed_on: string | null;
  archived_on: string | null;
  agent_notes: string | null;
  agent_commit: string | null;
}

// Dates are formatted in SQL so the API returns the same UTC ISO strings as
// the CLI regardless of the mysql2 timezone setting.
const iso = (col: string) => `DATE_FORMAT(${col}, '%Y-%m-%dT%H:%i:%sZ') AS ${col}`;

const TICKET_COLUMNS = `id, ticket_name, ticket_body, ticket_type,
  ready_to_implement, in_progress, completed, reviewed, archived,
  ${iso("created_on")}, created_by, ${iso("ready_on")},
  ${iso("completed_on")}, ${iso("archived_on")}, agent_notes, agent_commit`;

function mapTicket(row: TicketRow): Ticket {
  return {
    id: row.id,
    ticket_name: row.ticket_name,
    ticket_body: row.ticket_body,
    ticket_type: row.ticket_type,
    ready_to_implement: !!row.ready_to_implement,
    in_progress: !!row.in_progress,
    completed: !!row.completed,
    reviewed: !!row.reviewed,
    archived: !!row.archived,
    created_on: row.created_on,
    created_by: row.created_by,
    ready_on: row.ready_on,
    completed_on: row.completed_on,
    archived_on: row.archived_on,
    agent_notes: row.agent_notes,
    agent_commit: row.agent_commit,
  };
}

/** All tickets (archived included), newest first. */
export async function getTickets(): Promise<Ticket[]> {
  const rows = await executeQuery<TicketRow[]>(
    `SELECT ${TICKET_COLUMNS} FROM ltc_tickets ORDER BY id DESC`,
  );
  return rows.map(mapTicket);
}

export async function getTicketById(id: number): Promise<Ticket | null> {
  const rows = await executeQuery<TicketRow[]>(
    `SELECT ${TICKET_COLUMNS} FROM ltc_tickets WHERE id = ? LIMIT 1`,
    [id],
  );
  return rows.length ? mapTicket(rows[0]) : null;
}

export async function createTicket(input: {
  ticket_name: string;
  ticket_body: string;
  ticket_type: TicketType;
  created_by: string;
}): Promise<Ticket> {
  const result = await executeQuery<ResultSetHeader>(
    `INSERT INTO ltc_tickets (ticket_name, ticket_body, ticket_type, created_by, created_on)
     VALUES (?, ?, ?, ?, UTC_TIMESTAMP())`,
    [input.ticket_name, input.ticket_body, input.ticket_type, input.created_by],
  );
  if (!result.insertId) {
    throw new Error("Failed to insert ticket, no insertId returned");
  }
  const ticket = await getTicketById(result.insertId);
  if (!ticket) throw new Error("Inserted ticket could not be read back");
  return ticket;
}

/**
 * Builds the SET clause (and optional guard) for a partial update.
 *
 * Stage flags follow the waterfall: checking a stage sets every earlier one,
 * unchecking a stage clears every later one, so the three booleans always
 * form a prefix. Only one stage flag may change per request.
 *
 * Marking ready is guarded (`WHERE ... in_progress = 0 ...`) so a click on a
 * stale page cannot re-queue a ticket the agent has already started.
 */
export function buildTicketUpdate(patch: TicketPatch): {
  sets: string[];
  params: (string | number)[];
  guard: string | null;
} {
  const sets: string[] = [];
  const params: (string | number)[] = [];
  let guard: string | null = null;

  if (patch.ticket_name !== undefined) {
    sets.push("ticket_name = ?");
    params.push(patch.ticket_name);
  }
  if (patch.ticket_body !== undefined) {
    sets.push("ticket_body = ?");
    params.push(patch.ticket_body);
  }
  if (patch.ticket_type !== undefined) {
    sets.push("ticket_type = ?");
    params.push(patch.ticket_type);
  }

  if (patch.ready_to_implement === true) {
    sets.push("ready_to_implement = 1", "ready_on = UTC_TIMESTAMP()");
    guard = "in_progress = 0 AND completed = 0 AND reviewed = 0 AND archived = 0";
  } else if (patch.ready_to_implement === false) {
    sets.push("ready_to_implement = 0", "ready_on = NULL");
  }

  const stageFields = TICKET_STAGES.filter((s) => patch[s] !== undefined);
  if (stageFields.length > 1) {
    throw new Error("Only one stage flag may change per request");
  }
  const stage = stageFields[0];
  if (stage) {
    const on = patch[stage] === true;
    const keepCompletedOn = "completed_on = COALESCE(completed_on, UTC_TIMESTAMP())";
    if (stage === "in_progress") {
      sets.push(
        on
          ? "in_progress = 1"
          : "in_progress = 0, completed = 0, reviewed = 0, completed_on = NULL",
      );
    } else if (stage === "completed") {
      sets.push(
        on
          ? `in_progress = 1, completed = 1, ${keepCompletedOn}`
          : "completed = 0, reviewed = 0, completed_on = NULL",
      );
    } else {
      sets.push(
        on
          ? `in_progress = 1, completed = 1, reviewed = 1, ${keepCompletedOn}`
          : "reviewed = 0",
      );
    }
  }

  if (patch.archived === true) {
    sets.push("archived = 1", "archived_on = UTC_TIMESTAMP()");
  } else if (patch.archived === false) {
    sets.push("archived = 0", "archived_on = NULL");
  }

  return { sets, params, guard };
}

/** Applies a partial update in one statement and returns the fresh row. */
export async function updateTicket(
  id: number,
  patch: TicketPatch,
): Promise<TicketUpdateResult> {
  const { sets, params, guard } = buildTicketUpdate(patch);
  if (sets.length === 0) {
    const ticket = await getTicketById(id);
    return ticket ? { status: "ok", ticket } : { status: "not_found" };
  }

  const result = await executeQuery<ResultSetHeader>(
    `UPDATE ltc_tickets SET ${sets.join(", ")}
     WHERE id = ?${guard ? ` AND ${guard}` : ""}`,
    [...params, id],
  );

  const ticket = await getTicketById(id);
  if (!ticket) return { status: "not_found" };
  if (result.affectedRows === 0) {
    return {
      status: "conflict",
      message: "Ticket can only be marked ready before work has started",
    };
  }
  return { status: "ok", ticket };
}

export async function deleteTicket(id: number): Promise<boolean> {
  const result = await executeQuery<ResultSetHeader>(
    "DELETE FROM ltc_tickets WHERE id = ?",
    [id],
  );
  return result.affectedRows > 0;
}
