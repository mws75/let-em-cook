"use client";
import { useState } from "react";
import { Ticket, TicketType } from "@/types/types";

export type TicketFormValues = {
  ticket_name: string;
  ticket_body: string;
  ticket_type: TicketType;
};

type TicketFormModalProps = {
  title: string;
  submitLabel: string;
  initial?: Pick<Ticket, "ticket_name" | "ticket_body" | "ticket_type">;
  onClose: () => void;
  onSubmit: (values: TicketFormValues) => Promise<void>;
};

export const ticketFieldClass =
  "w-full px-3 py-2 bg-background border border-border rounded-xl text-text placeholder:text-text-secondary/50 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-colors";

export default function TicketFormModal({
  title,
  submitLabel,
  initial,
  onClose,
  onSubmit,
}: TicketFormModalProps) {
  const [name, setName] = useState(initial?.ticket_name ?? "");
  const [body, setBody] = useState(initial?.ticket_body ?? "");
  const [type, setType] = useState<TicketType>(initial?.ticket_type ?? "bug");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !body.trim()) {
      setError("Title and description are required");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        ticket_name: name.trim(),
        ticket_body: body.trim(),
        ticket_type: type,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save ticket");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ticket-form-title"
        className="bg-surface border border-border rounded-2xl w-full max-w-lg overflow-hidden"
      >
        <div className="bg-gradient-to-r from-primary/20 via-secondary/20 to-primary/20 h-2" />
        <div className="px-5 pt-4 pb-3 border-b border-border/50 border-dashed">
          <h2 id="ticket-form-title" className="text-2xl font-bold text-text">
            {title}
          </h2>
        </div>
        <div className="px-5 py-4 space-y-3">
          <div className="flex gap-2">
            {(["bug", "feature"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`px-3 py-1.5 rounded-lg border text-sm font-semibold transition-colors ${
                  type === t
                    ? "bg-primary/30 border-primary text-text"
                    : "bg-surface border-border text-text-secondary hover:bg-muted"
                }`}
              >
                {t === "bug" ? "Bug" : "Feature"}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Title"
            maxLength={255}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={ticketFieldClass}
          />
          <textarea
            placeholder="Describe the bug or feature…"
            maxLength={10000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`${ticketFieldClass} min-h-40`}
          />
          {error && <p className="text-sm text-error">{error}</p>}
        </div>
        <div className="px-5 pb-5 flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="flex-1 px-4 py-2 bg-primary hover:bg-primary/80 border border-border rounded-xl font-bold text-text transition-colors disabled:opacity-50"
          >
            {saving ? "Saving..." : submitLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-accent hover:bg-accent/80 border border-border rounded-xl font-bold text-text transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
