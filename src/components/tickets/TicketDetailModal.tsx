"use client";
import { useState } from "react";
import { Archive, ArchiveRestore, Pencil, Trash2, X } from "lucide-react";
import { Ticket } from "@/types/types";
import { getTicketStage, isTicketReady, TICKET_FILTERS } from "@/lib/helpers/tickets";
import { formatDate, TicketPatchBody } from "./ticketApi";
import {
  ReadyBadge,
  ReadyButton,
  StageCheckboxes,
  TypeBadge,
  ticketHighlightClass,
} from "./TicketParts";
import TicketFormModal, { TicketFormValues } from "./TicketFormModal";

type TicketDetailModalProps = {
  ticket: Ticket;
  saving: boolean;
  onClose: () => void;
  onPatch: (fields: TicketPatchBody) => Promise<void>;
  onDelete: () => Promise<void>;
};

const stageLabel = (t: Ticket) =>
  TICKET_FILTERS.find((f) => f.value === getTicketStage(t))?.label ?? "";

export default function TicketDetailModal({
  ticket,
  saving,
  onClose,
  onPatch,
  onDelete,
}: TicketDetailModalProps) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <TicketFormModal
        title={`Edit ticket #${ticket.id}`}
        submitLabel="Save"
        initial={ticket}
        onClose={() => setEditing(false)}
        onSubmit={async (values: TicketFormValues) => {
          // Send only what changed so concurrent agent writes are untouched.
          const changed: TicketPatchBody = {};
          if (values.ticket_name !== ticket.ticket_name) changed.ticket_name = values.ticket_name;
          if (values.ticket_body !== ticket.ticket_body) changed.ticket_body = values.ticket_body;
          if (values.ticket_type !== ticket.ticket_type) changed.ticket_type = values.ticket_type;
          if (Object.keys(changed).length > 0) await onPatch(changed);
          setEditing(false);
        }}
      />
    );
  }

  const handleDelete = async () => {
    if (!window.confirm(`Delete ticket #${ticket.id}? This cannot be undone.`)) return;
    await onDelete();
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-40 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className={`border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto ${ticketHighlightClass(ticket)}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-detail-title"
      >
        <div className="px-5 pt-4 pb-3 border-b border-border/50 border-dashed">
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={ticket.ticket_type} />
            {isTicketReady(ticket) && <ReadyBadge />}
            <span className="text-xs font-semibold text-text-secondary">
              {ticket.archived ? "Archived" : stageLabel(ticket)}
            </span>
            <button
              onClick={onClose}
              aria-label="Close"
              className="ml-auto p-1 rounded-lg text-text-secondary hover:bg-muted"
            >
              <X size={18} />
            </button>
          </div>
          <h2 id="ticket-detail-title" className="text-2xl font-bold text-text mt-2">
            #{ticket.id} · {ticket.ticket_name}
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            {ticket.created_by} · Created {formatDate(ticket.created_on)}
            {ticket.ready_on && <> · Ready {formatDate(ticket.ready_on)}</>}
            {ticket.completed_on && <> · Completed {formatDate(ticket.completed_on)}</>}
            {ticket.archived_on && <> · Archived {formatDate(ticket.archived_on)}</>}
          </p>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-text whitespace-pre-wrap">{ticket.ticket_body}</p>

          {(ticket.agent_notes || ticket.agent_commit) && (
            <div className="rounded-xl border border-border bg-muted/60 p-3 text-sm space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                Ticket-support agent
              </p>
              {ticket.agent_commit && (
                <p className="text-text">
                  Commit: <code className="font-mono">{ticket.agent_commit}</code>
                </p>
              )}
              {ticket.agent_notes && (
                <p className="text-text whitespace-pre-wrap">{ticket.agent_notes}</p>
              )}
            </div>
          )}

          <StageCheckboxes ticket={ticket} disabled={saving} onPatch={onPatch} />

          <div className="flex flex-wrap gap-2 pt-2 border-t border-border/60">
            <ReadyButton ticket={ticket} disabled={saving} onPatch={onPatch} />
            <button
              onClick={() => setEditing(true)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border border-border bg-surface text-text hover:bg-muted disabled:opacity-50"
            >
              <Pencil size={14} /> Edit
            </button>
            <button
              onClick={() => onPatch({ archived: !ticket.archived })}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border border-border bg-surface text-text hover:bg-muted disabled:opacity-50"
            >
              {ticket.archived ? (
                <><ArchiveRestore size={14} /> Unarchive</>
              ) : (
                <><Archive size={14} /> Archive</>
              )}
            </button>
            <button
              onClick={handleDelete}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold border border-border bg-accent/30 text-text hover:bg-accent/50 disabled:opacity-50 ml-auto"
            >
              <Trash2 size={14} /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
