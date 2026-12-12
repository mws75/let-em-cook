"use client";
import { Ticket } from "@/types/types";
import { isTicketReady } from "@/lib/helpers/tickets";
import { formatDate, TicketPatchBody } from "./ticketApi";
import {
  ReadyBadge,
  ReadyButton,
  StageCheckboxes,
  TypeBadge,
  ticketHighlightClass,
} from "./TicketParts";

type TicketTileProps = {
  ticket: Ticket;
  saving: boolean;
  onClick: () => void;
  onPatch: (fields: TicketPatchBody) => void;
};

export default function TicketTile({
  ticket,
  saving,
  onClick,
  onPatch,
}: TicketTileProps) {
  return (
    <div
      onClick={onClick}
      className={`border border-border rounded-2xl p-4 flex flex-col gap-2 cursor-pointer hover:shadow-md transition-shadow ${ticketHighlightClass(ticket)}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={ticket.ticket_type} />
        {isTicketReady(ticket) && <ReadyBadge />}
        <span className="text-xs text-text-secondary ml-auto">#{ticket.id}</span>
      </div>
      <h3 className="font-bold text-text leading-snug">{ticket.ticket_name}</h3>
      <p className="text-xs text-text-secondary">
        {ticket.created_by} · {formatDate(ticket.created_on)}
        {ticket.completed && ticket.completed_on && (
          <> · Completed {formatDate(ticket.completed_on)}</>
        )}
        {ticket.archived && ticket.archived_on && (
          <> · Archived {formatDate(ticket.archived_on)}</>
        )}
      </p>
      <p className="text-sm text-text line-clamp-3 whitespace-pre-line">
        {ticket.ticket_body}
      </p>
      <div className="mt-auto pt-2 border-t border-border/60 flex flex-col gap-2">
        <StageCheckboxes ticket={ticket} disabled={saving} onPatch={onPatch} />
        <div>
          <ReadyButton ticket={ticket} disabled={saving} onPatch={onPatch} />
        </div>
      </div>
    </div>
  );
}
