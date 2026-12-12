import { NextRequest, NextResponse } from "next/server";
import {
  requireAdmin,
  UnauthenticatedError,
  ForbiddenError,
} from "@/lib/auth";
import {
  createTicket,
  deleteTicket,
  getTickets,
  updateTicket,
  TicketPatch,
  TICKET_STAGES,
} from "@/lib/database/tickets";
import { TicketType } from "@/types/types";

/**
 * Admin-only ticket tracker API (ltc_tickets).
 *   GET                 → { tickets }
 *   POST   {ticket_name, ticket_body, ticket_type}        → { ticket }
 *   PATCH  {id, ...TicketPatch}                          → { ticket }
 *   DELETE ?id=123                                       → { success }
 * agent_notes / agent_commit are read-only here; only scripts/tickets-cli.mjs
 * writes them. No rate limit: every call is admin-gated and hits no paid API.
 */

const MAX_NAME_LENGTH = 255;
const MAX_BODY_LENGTH = 10_000;
const TICKET_TYPES: TicketType[] = ["bug", "feature"];
const BOOLEAN_FIELDS = [
  "ready_to_implement",
  ...TICKET_STAGES,
  "archived",
] as const;

class ValidationError extends Error {}

function handleError(error: unknown, action: string) {
  if (error instanceof UnauthenticatedError) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (error instanceof ValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  console.error(`Failed to ${action} ticket(s)`, error);
  return NextResponse.json(
    { error: `Failed to ${action} ticket(s)` },
    { status: 500 },
  );
}

function parseId(value: unknown): number {
  const id = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
    throw new ValidationError("A valid ticket id is required");
  }
  return id;
}

function parseText(value: unknown, field: string, max: number): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new ValidationError(`${field} must be ${max} characters or fewer`);
  }
  return trimmed;
}

function parseType(value: unknown): TicketType {
  if (!TICKET_TYPES.includes(value as TicketType)) {
    throw new ValidationError("ticket_type must be 'bug' or 'feature'");
  }
  return value as TicketType;
}

async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error();
    }
    return body as Record<string, unknown>;
  } catch {
    throw new ValidationError("Request body must be a JSON object");
  }
}

/** Validates a PATCH body into a TicketPatch. Unknown/read-only keys → 400. */
function parseTicketPatch(body: Record<string, unknown>): TicketPatch {
  const patch: TicketPatch = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === "id") continue;
    if (key === "ticket_name") {
      patch.ticket_name = parseText(value, "ticket_name", MAX_NAME_LENGTH);
    } else if (key === "ticket_body") {
      patch.ticket_body = parseText(value, "ticket_body", MAX_BODY_LENGTH);
    } else if (key === "ticket_type") {
      patch.ticket_type = parseType(value);
    } else if ((BOOLEAN_FIELDS as readonly string[]).includes(key)) {
      if (typeof value !== "boolean") {
        throw new ValidationError(`${key} must be a boolean`);
      }
      patch[key as (typeof BOOLEAN_FIELDS)[number]] = value;
    } else {
      throw new ValidationError(`Field '${key}' cannot be updated`);
    }
  }
  if (TICKET_STAGES.filter((s) => patch[s] !== undefined).length > 1) {
    throw new ValidationError("Only one stage flag may change per request");
  }
  return patch;
}

export async function GET() {
  try {
    await requireAdmin();
    const tickets = await getTickets();
    return NextResponse.json({ tickets }, { status: 200 });
  } catch (error) {
    return handleError(error, "fetch");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAdmin();
    const body = await readJson(request);
    const ticket = await createTicket({
      ticket_name: parseText(body.ticket_name, "ticket_name", MAX_NAME_LENGTH),
      ticket_body: parseText(body.ticket_body, "ticket_body", MAX_BODY_LENGTH),
      ticket_type:
        body.ticket_type === undefined ? "bug" : parseType(body.ticket_type),
      created_by: user.email,
    });
    return NextResponse.json({ ticket }, { status: 201 });
  } catch (error) {
    return handleError(error, "create");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireAdmin();
    const body = await readJson(request);
    const id = parseId(body.id);
    const patch = parseTicketPatch(body);

    const result = await updateTicket(id, patch);
    if (result.status === "not_found") {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }
    if (result.status === "conflict") {
      return NextResponse.json({ error: result.message }, { status: 409 });
    }
    return NextResponse.json({ ticket: result.ticket }, { status: 200 });
  } catch (error) {
    return handleError(error, "update");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireAdmin();
    const id = parseId(request.nextUrl.searchParams.get("id"));
    const deleted = await deleteTicket(id);
    if (!deleted) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    return handleError(error, "delete");
  }
}
