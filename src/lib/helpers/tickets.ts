import { Ticket } from "@/types/types";

/**
 * Ticket lifecycle helpers shared by the /tickets page and tests.
 * Mirrors the ticket-support-agent contract: a ticket is "ready" only while
 * it is flagged and not yet in progress, and the stage shown is the first
 * true one in the order reviewed, completed, in_progress, ready, open.
 */

export type TicketStage =
  | "open"
  | "ready"
  | "in_progress"
  | "completed"
  | "reviewed";

export type TicketFilter = "all" | TicketStage | "archived";

export const TICKET_FILTERS: { value: TicketFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "ready", label: "Ready" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
  { value: "reviewed", label: "Reviewed" },
  { value: "archived", label: "Archived" },
];

type StageFlags = Pick<
  Ticket,
  "ready_to_implement" | "in_progress" | "completed" | "reviewed" | "archived"
>;

export function isTicketReady(t: StageFlags): boolean {
  return (
    t.ready_to_implement &&
    !t.in_progress &&
    !t.completed &&
    !t.reviewed &&
    !t.archived
  );
}

export function getTicketStage(t: StageFlags): TicketStage {
  if (t.reviewed) return "reviewed";
  if (t.completed) return "completed";
  if (t.in_progress) return "in_progress";
  if (isTicketReady(t)) return "ready";
  return "open";
}

/** Archived tickets only appear under the Archived filter. */
export function matchesTicketFilter(t: StageFlags, filter: TicketFilter): boolean {
  if (filter === "archived") return t.archived;
  if (t.archived) return false;
  if (filter === "all") return true;
  return getTicketStage(t) === filter;
}

/** The Ready button is shown only before work has started. */
export function canToggleReady(t: StageFlags): boolean {
  return !t.in_progress && !t.completed && !t.reviewed && !t.archived;
}
