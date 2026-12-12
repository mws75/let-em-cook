// Pure logic for scripts/tickets-cli.mjs (ticket-support-agent contract).
// No I/O here except through the injected `execute(sql, params)` function,
// which must resolve to mysql2's [rows] / [ResultSetHeader] tuple.

export class CliError extends Error {
  constructor(message) {
    super(message);
    this.name = "CliError";
  }
}

export const USAGE = `Usage: node scripts/tickets-cli.mjs <command>
  list-ready
  start <id>
  complete <id> --commit <sha> --notes "<text>"
  block <id> --notes "<text>"`;

const READY_WHERE =
  "ready_to_implement = 1 AND in_progress = 0 AND completed = 0 AND reviewed = 0 AND archived = 0";

/** yyyy-MM-ddTHH:mm:ssZ (UTC) — the contract's timestamp format. */
export function formatTimestamp(date) {
  return date.toISOString().replace(/\.\d{3}Z$/, "Z");
}

/** Same instant as a MySQL DATETIME literal (UTC). */
export function toMysqlDatetime(date) {
  return formatTimestamp(date).replace("T", " ").replace("Z", "");
}

export function parseArgs(argv) {
  const [command, ...rest] = argv;
  if (!command) throw new CliError(USAGE);

  const positional = [];
  const options = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const value = rest[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new CliError(`Missing value for --${key}`);
      }
      options[key] = value;
      i++;
    } else {
      positional.push(arg);
    }
  }

  const parsed = { command, options };
  if (command === "list-ready") return parsed;
  if (!["start", "complete", "block"].includes(command)) {
    throw new CliError(`Unknown command '${command}'\n${USAGE}`);
  }

  const idText = positional[0];
  if (!idText || !/^\d+$/.test(idText) || Number(idText) <= 0) {
    throw new CliError(`${command} requires a positive integer ticket id`);
  }
  parsed.id = Number(idText);

  if (command === "complete") {
    if (!options.commit?.trim()) throw new CliError("complete requires --commit <sha>");
    if (options.commit.length > 255) throw new CliError("--commit is longer than 255 characters");
  }
  if (command === "complete" || command === "block") {
    if (!options.notes?.trim()) throw new CliError(`${command} requires --notes "<text>"`);
  }
  return parsed;
}

export function mapReadyRow(row) {
  return {
    id: row.id,
    title: row.ticket_name,
    body: row.ticket_body,
    type: row.ticket_type,
    createdOn: row.created_on,
    createdBy: row.created_by,
  };
}

async function listReady(execute, warn) {
  try {
    const [rows] = await execute(
      `SELECT id, ticket_name, ticket_body, ticket_type,
              DATE_FORMAT(created_on, '%Y-%m-%dT%H:%i:%sZ') AS created_on,
              created_by
       FROM ltc_tickets
       WHERE ${READY_WHERE}
       ORDER BY id ASC`,
      [],
    );
    return rows.map(mapReadyRow);
  } catch (error) {
    if (error && error.code === "ER_NO_SUCH_TABLE") {
      warn("ltc_tickets does not exist yet (apply migrations/006_tickets.sql); no ready tickets.");
      return [];
    }
    throw error;
  }
}

/**
 * Runs a guarded UPDATE. affectedRows = 0 means the ticket is missing or was
 * not in an allowed state, so two agent runs can't double-process it.
 */
async function guardedUpdate(execute, id, setSql, params, guardSql, stateError) {
  const [result] = await execute(
    `UPDATE ltc_tickets SET ${setSql} WHERE id = ? AND ${guardSql}`,
    [...params, id],
  );
  if (result.affectedRows > 0) return { ok: true };

  const [rows] = await execute("SELECT id FROM ltc_tickets WHERE id = ? LIMIT 1", [id]);
  if (rows.length === 0) throw new CliError(`Ticket ${id} not found`);
  throw new CliError(`Ticket ${id} ${stateError}`);
}

/**
 * Executes a parsed command. Returns the value to print to stdout as JSON.
 * @param {(sql: string, params: unknown[]) => Promise<[any, any]>} execute
 */
export async function runCommand(execute, parsed, { now = new Date(), warn = () => {} } = {}) {
  const { command, id, options } = parsed;
  switch (command) {
    case "list-ready":
      return listReady(execute, warn);
    case "start":
      return guardedUpdate(
        execute,
        id,
        "in_progress = 1, agent_notes = ?",
        [`Started by ticket-support-agent ${formatTimestamp(now)}`],
        READY_WHERE,
        "is not ready (start requires a ready ticket)",
      );
    case "complete":
      return guardedUpdate(
        execute,
        id,
        "completed = 1, completed_on = ?, agent_commit = ?, agent_notes = ?",
        [toMysqlDatetime(now), options.commit.trim(), options.notes],
        "in_progress = 1 AND completed = 0 AND reviewed = 0 AND archived = 0",
        "is not in progress (complete requires an in-progress ticket)",
      );
    case "block":
      return guardedUpdate(
        execute,
        id,
        "in_progress = 0, ready_to_implement = 0, ready_on = NULL, agent_notes = ?",
        [options.notes],
        "completed = 0 AND reviewed = 0 AND archived = 0 AND (ready_to_implement = 1 OR in_progress = 1)",
        "is not ready or in progress (block requires one of those)",
      );
    default:
      throw new CliError(`Unknown command '${command}'`);
  }
}
