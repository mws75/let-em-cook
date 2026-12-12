"use client";
import { Bug, Sparkles } from "lucide-react";
import { Ticket } from "@/types/types";
import { canToggleReady, isTicketReady } from "@/lib/helpers/tickets";
import { TicketPatchBody } from "./ticketApi";

/** Ready tickets: 4px amber left border + amber background (ticket contract). */
export function ticketHighlightClass(ticket: Ticket): string {
  if (isTicketReady(ticket)) return "border-l-4 border-l-[#FF991F] bg-[#FFF7E6]";
  if (ticket.reviewed) return "bg-muted opacity-70";
  return "bg-surface";
}

export function TypeBadge({ type }: { type: Ticket["ticket_type"] }) {
  return type === "bug" ? (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-accent/30 text-text">
      <Bug size={12} strokeWidth={2} /> Bug
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-primary/30 text-text">
      <Sparkles size={12} strokeWidth={2} /> Feature
    </span>
  );
}

export function ReadyBadge() {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-[#FF991F] text-white">
      Ready to Implement
    </span>
  );
}

/** "Ready to Implement" / "Unmark Ready"; hidden once work has started. */
export function ReadyButton({
  ticket,
  disabled,
  onPatch,
}: {
  ticket: Ticket;
  disabled?: boolean;
  onPatch: (fields: TicketPatchBody) => void;
}) {
  if (!canToggleReady(ticket)) return null;
  const ready = ticket.ready_to_implement;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onPatch({ ready_to_implement: !ready });
      }}
      className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50 ${
        ready
          ? "bg-surface border-[#FF991F] text-text hover:bg-[#FFF7E6]"
          : "bg-[#FF991F] border-[#FF991F] text-white hover:bg-[#FF991F]/85"
      }`}
    >
      {ready ? "Unmark Ready" : "Ready to Implement"}
    </button>
  );
}

const STAGES = [
  { field: "in_progress", label: "In Progress" },
  { field: "completed", label: "Completed" },
  { field: "reviewed", label: "Reviewed" },
] as const;

/** Waterfall checkboxes; the server applies prefix semantics per click. */
export function StageCheckboxes({
  ticket,
  disabled,
  onPatch,
}: {
  ticket: Ticket;
  disabled?: boolean;
  onPatch: (fields: TicketPatchBody) => void;
}) {
  return (
    <div
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text"
      onClick={(e) => e.stopPropagation()}
    >
      {STAGES.map(({ field, label }) => (
        <label key={field} className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={ticket[field]}
            disabled={disabled || ticket.archived}
            onChange={() => onPatch({ [field]: !ticket[field] })}
            className="accent-primary"
          />
          {label}
        </label>
      ))}
    </div>
  );
}
