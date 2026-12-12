"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Archive, Plus, Search } from "lucide-react";
import { Ticket } from "@/types/types";
import {
  matchesTicketFilter,
  TicketFilter,
  TICKET_FILTERS,
} from "@/lib/helpers/tickets";
import {
  createTicketRequest,
  deleteTicketRequest,
  fetchTickets,
  patchTicket,
  TicketPatchBody,
} from "./ticketApi";
import TicketTile from "./TicketTile";
import TicketFormModal from "./TicketFormModal";
import TicketDetailModal from "./TicketDetailModal";

export default function TicketsBoard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<TicketFilter>("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTickets(await fetchTickets());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load: state is already loading=true, so only set it in callbacks.
  useEffect(() => {
    let cancelled = false;
    fetchTickets()
      .then((data) => !cancelled && setTickets(data))
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load tickets");
        }
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const c = {} as Record<TicketFilter, number>;
    for (const { value } of TICKET_FILTERS) {
      c[value] = tickets.filter((t) => matchesTicketFilter(t, value)).length;
    }
    return c;
  }, [tickets]);

  const visible = useMemo(() => {
    const q = search.toLowerCase().trim();
    return tickets.filter(
      (t) =>
        matchesTicketFilter(t, filter) &&
        (!q ||
          t.ticket_name.toLowerCase().includes(q) ||
          t.ticket_body.toLowerCase().includes(q) ||
          String(t.id) === q.replace(/^#/, "")),
    );
  }, [tickets, filter, search]);

  const selected = tickets.find((t) => t.id === selectedId) ?? null;

  const handlePatch = async (id: number, fields: TicketPatchBody) => {
    setSavingId(id);
    try {
      const updated = await patchTicket(id, fields);
      setTickets((prev) => prev.map((t) => (t.id === id ? updated : t)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update ticket");
      // Server state may have moved (e.g. the agent started it) — resync.
      void load();
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    setSavingId(id);
    try {
      await deleteTicketRequest(id);
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setSelectedId(null);
      toast.success("Ticket deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete ticket");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-4 pb-20 space-y-5">
        <div className="flex flex-wrap items-center gap-3 mt-6 sm:mt-10">
          <div>
            <Link
              href="/dashboard"
              className="text-xs font-semibold text-text-secondary hover:text-text"
            >
              ← Dashboard
            </Link>
            <h1 className="text-2xl md:text-4xl text-text font-bold">Tickets</h1>
          </div>
          <div className="relative flex-1 min-w-48 sm:max-w-sm sm:ml-auto">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary"
            />
            <input
              type="search"
              placeholder="Search tickets…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-border rounded-xl bg-surface text-text placeholder-text-secondary focus:outline-none focus:border-accent transition-colors"
            />
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary/80 border border-border rounded-xl font-bold text-text transition-colors"
          >
            <Plus size={16} /> New Ticket
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border border-border rounded-2xl bg-surface p-2">
          {TICKET_FILTERS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                value === "archived" ? "sm:ml-auto" : ""
              } ${
                filter === value
                  ? value === "ready"
                    ? "bg-[#FF991F] text-white"
                    : "bg-primary/40 text-text"
                  : "text-text-secondary hover:bg-muted"
              }`}
            >
              {value === "archived" && <Archive size={13} />}
              {label}
              <span className="text-xs tabular-nums opacity-80">{counts[value]}</span>
            </button>
          ))}
        </div>

        {loading && <p className="text-center text-text-secondary py-10">Loading tickets…</p>}
        {error && (
          <p className="text-center text-error py-10">
            {error} —{" "}
            <button onClick={() => void load()} className="underline">
              Retry
            </button>
          </p>
        )}
        {!loading && !error && visible.length === 0 && (
          <p className="text-center text-text-secondary py-10">
            {search
              ? `No tickets match "${search}"`
              : filter === "all"
                ? "No tickets yet — click New Ticket to add one."
                : "No tickets in this view."}
          </p>
        )}
        {!loading && !error && visible.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visible.map((ticket) => (
              <TicketTile
                key={ticket.id}
                ticket={ticket}
                saving={savingId === ticket.id}
                onClick={() => setSelectedId(ticket.id)}
                onPatch={(fields) => void handlePatch(ticket.id, fields)}
              />
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <TicketFormModal
          title="New Ticket"
          submitLabel="Create"
          onClose={() => setShowCreate(false)}
          onSubmit={async (values) => {
            const created = await createTicketRequest(values);
            setTickets((prev) => [created, ...prev]);
            setShowCreate(false);
            toast.success(`Ticket #${created.id} created`);
          }}
        />
      )}

      {selected && (
        <TicketDetailModal
          ticket={selected}
          saving={savingId === selected.id}
          onClose={() => setSelectedId(null)}
          onPatch={(fields) => handlePatch(selected.id, fields)}
          onDelete={() => handleDelete(selected.id)}
        />
      )}
    </div>
  );
}
