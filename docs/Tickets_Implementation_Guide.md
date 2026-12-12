# Tickets Implementation Guide

An admin-only bug/feature tracker at `/tickets`. Tickets you mark **Ready to Implement** are picked up by the ticket-support-agent (`claude-agents/.claude/skills/ticket-support-agent`), which implements them and reports back through `scripts/tickets-cli.mjs`. The binding spec is that skill's `reference/ticket-contract.md`.

---

## 1. Turn it on (one-time)

1. **Apply migration 006** against `one-offs-v2` (PlanetScale console or your usual SQL client):
   `migrations/006_tickets.sql` creates `ltc_tickets`.
2. **Make yourself an admin.** The page and API only open for `ltc_users.role = 'admin'`:
   ```sql
   UPDATE ltc_users SET role = 'admin' WHERE email = '<your email>';
   ```
   (`role` already exists on `ltc_users` in prod; it just isn't in `src/db/schema.sql`.)
3. Reload the dashboard. A **Tickets** link appears in the footer next to Contact (admins only).

Until step 1 is done, `/tickets` shows a load error and `tickets-cli.mjs list-ready` prints `[]` with a note on stderr.

---

## 2. How it fits together

```
/tickets (server page, requireAdmin → 404 for everyone else)
  └─ TicketsBoard (client) → /api/tickets (requireAdmin → 401/403)
       └─ src/lib/database/tickets.ts → ltc_tickets
scripts/tickets-cli.mjs (agent) ──────────────────────→ ltc_tickets
```

| Piece | File |
| --- | --- |
| Migration | `migrations/006_tickets.sql` |
| Admin check | `requireAdmin()`, `isAdmin()`, `ForbiddenError` in `src/lib/auth.ts` |
| Query module | `src/lib/database/tickets.ts` |
| API | `src/app/api/tickets/route.ts` (GET, POST, PATCH, DELETE `?id=`) |
| Page | `src/app/tickets/page.tsx` + `src/components/tickets/*` |
| Stage helpers | `src/lib/helpers/tickets.ts` |
| Nav link | dashboard footer, driven by `isAdmin` from `GET /api/user/subscription` |
| Agent CLI | `scripts/tickets-cli.mjs` + `scripts/tickets-cli-core.mjs` |

---

## 3. Lifecycle

`open → ready → in_progress → completed → reviewed`, plus `archived` on the side.

- **Ready** = `ready_to_implement && !in_progress && !completed && !reviewed && !archived`. The button reads **Ready to Implement** / **Unmark Ready** and disappears once work starts. Ready tiles get a 4px `#FF991F` left border, `#FFF7E6` background and a badge.
- **Stage checkboxes are a waterfall**: checking a stage also sets the earlier ones; unchecking clears the later ones. One stage change per PATCH.
- Marking ready is a guarded UPDATE (`WHERE in_progress = 0 ...`), so a stale page can't re-queue a ticket the agent already started (API returns 409).
- Every app write updates only the columns that changed, so it never overwrites `agent_notes` / `agent_commit`. Those two are read-only in the UI and API.

---

## 4. Agent CLI

Loads `.env.local` then `.env` and uses the same `DATABASE_*` settings as the app.

```bash
node scripts/tickets-cli.mjs list-ready
node scripts/tickets-cli.mjs start 12
node scripts/tickets-cli.mjs complete 12 --commit abc1234 --notes "Fixed the save button"
node scripts/tickets-cli.mjs block 12 --notes "Needs a product decision"
```

- `list-ready` → JSON `[{id, title, body, type, createdOn, createdBy}]`, oldest first.
- `start` only from ready; `complete` only from in progress (leaves `in_progress = 1`); `block` only from ready or in progress (clears ready + in progress). Each is one conditional `UPDATE ... WHERE`; zero affected rows → error.
- Failures (unknown id, wrong state, bad args) → message on stderr, exit 1.

---

## 5. Testing

```bash
npm test -- tickets
```

Covers the query module (mocked pool), the API admin gate and validation, the stage helpers, and the CLI core (fake `execute`). Nothing touches a real database.

Manual check after the migration: create a ticket → Ready to Implement → `node scripts/tickets-cli.mjs list-ready` shows it → `start` → tile moves to In Progress → `complete` → agent notes and commit appear on the detail view.
