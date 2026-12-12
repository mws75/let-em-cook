import { Ticket } from "@/types/types";

export type TicketPatchBody = Partial<
  Pick<
    Ticket,
    | "ticket_name"
    | "ticket_body"
    | "ticket_type"
    | "ready_to_implement"
    | "in_progress"
    | "completed"
    | "reviewed"
    | "archived"
  >
>;

async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

/** PATCHes only the changed fields; the server returns the fresh row. */
export async function patchTicket(
  id: number,
  fields: TicketPatchBody,
): Promise<Ticket> {
  const res = await fetch("/api/tickets", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, ...fields }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to update ticket"));
  return (await res.json()).ticket as Ticket;
}

export async function createTicketRequest(fields: {
  ticket_name: string;
  ticket_body: string;
  ticket_type: Ticket["ticket_type"];
}): Promise<Ticket> {
  const res = await fetch("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to create ticket"));
  return (await res.json()).ticket as Ticket;
}

export async function deleteTicketRequest(id: number): Promise<void> {
  const res = await fetch(`/api/tickets?id=${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to delete ticket"));
}

export async function fetchTickets(): Promise<Ticket[]> {
  const res = await fetch("/api/tickets");
  if (!res.ok) throw new Error(await errorMessage(res, "Failed to load tickets"));
  return (await res.json()).tickets as Ticket[];
}

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString() : "";
