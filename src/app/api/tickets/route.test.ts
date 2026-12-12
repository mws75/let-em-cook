/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";

jest.mock("@/lib/auth", () => {
  class UnauthenticatedError extends Error {}
  class ForbiddenError extends Error {}
  return {
    UnauthenticatedError,
    ForbiddenError,
    requireAdmin: jest.fn(),
  };
});

jest.mock("@/lib/database/tickets", () => ({
  TICKET_STAGES: ["in_progress", "completed", "reviewed"],
  getTickets: jest.fn(),
  createTicket: jest.fn(),
  updateTicket: jest.fn(),
  deleteTicket: jest.fn(),
}));

import { GET, POST, PATCH, DELETE } from "./route";
import * as auth from "@/lib/auth";
import * as db from "@/lib/database/tickets";

const mockRequireAdmin = auth.requireAdmin as jest.Mock;
const admin = { user_id: 1, email: "admin@example.com", role: "admin" };
const url = (path: string) => `http://localhost:3000${path}`;
const jsonRequest = (method: string, body: unknown) =>
  new NextRequest(url("/api/tickets"), { method, body: JSON.stringify(body) });

beforeEach(() => {
  jest.clearAllMocks();
  mockRequireAdmin.mockResolvedValue(admin);
});

describe("admin gate", () => {
  it("returns 401 when signed out", async () => {
    mockRequireAdmin.mockRejectedValueOnce(new auth.UnauthenticatedError());
    const res = await GET();
    expect(res.status).toBe(401);
    expect(db.getTickets).not.toHaveBeenCalled();
  });

  it("returns 403 for a non-admin on every method", async () => {
    mockRequireAdmin.mockRejectedValue(new auth.ForbiddenError());
    expect((await GET()).status).toBe(403);
    expect((await POST(jsonRequest("POST", { ticket_name: "a", ticket_body: "b" }))).status).toBe(403);
    expect((await PATCH(jsonRequest("PATCH", { id: 1, archived: true }))).status).toBe(403);
    expect((await DELETE(new NextRequest(url("/api/tickets?id=1"), { method: "DELETE" }))).status).toBe(403);
    expect(db.createTicket).not.toHaveBeenCalled();
    expect(db.updateTicket).not.toHaveBeenCalled();
    expect(db.deleteTicket).not.toHaveBeenCalled();
  });
});

describe("GET /api/tickets", () => {
  it("returns the tickets for an admin", async () => {
    (db.getTickets as jest.Mock).mockResolvedValueOnce([{ id: 1 }]);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ tickets: [{ id: 1 }] });
  });
});

describe("POST /api/tickets", () => {
  it("creates a ticket stamped with the admin's email", async () => {
    (db.createTicket as jest.Mock).mockResolvedValueOnce({ id: 5 });
    const res = await POST(
      jsonRequest("POST", { ticket_name: "  Title ", ticket_body: "Body", ticket_type: "feature" }),
    );
    expect(res.status).toBe(201);
    expect(db.createTicket).toHaveBeenCalledWith({
      ticket_name: "Title",
      ticket_body: "Body",
      ticket_type: "feature",
      created_by: "admin@example.com",
    });
  });

  it.each([
    [{ ticket_body: "Body" }],
    [{ ticket_name: "", ticket_body: "Body" }],
    [{ ticket_name: "x".repeat(256), ticket_body: "Body" }],
    [{ ticket_name: "Title", ticket_body: "Body", ticket_type: "chore" }],
  ])("returns 400 for invalid input %#", async (body) => {
    const res = await POST(jsonRequest("POST", body));
    expect(res.status).toBe(400);
    expect(db.createTicket).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/tickets", () => {
  it("passes only the allowed fields through", async () => {
    (db.updateTicket as jest.Mock).mockResolvedValueOnce({ status: "ok", ticket: { id: 3 } });
    const res = await PATCH(jsonRequest("PATCH", { id: 3, ready_to_implement: true }));
    expect(res.status).toBe(200);
    expect(db.updateTicket).toHaveBeenCalledWith(3, { ready_to_implement: true });
  });

  it.each([
    [{ ready_to_implement: true }],
    [{ id: "abc", archived: true }],
    [{ id: 3, agent_notes: "hacked" }],
    [{ id: 3, agent_commit: "abc123" }],
    [{ id: 3, archived: "yes" }],
    [{ id: 3, in_progress: true, completed: true }],
  ])("returns 400 for invalid patch %#", async (body) => {
    const res = await PATCH(jsonRequest("PATCH", body));
    expect(res.status).toBe(400);
    expect(db.updateTicket).not.toHaveBeenCalled();
  });

  it("maps conflict to 409 and not_found to 404", async () => {
    (db.updateTicket as jest.Mock)
      .mockResolvedValueOnce({ status: "conflict", message: "nope" })
      .mockResolvedValueOnce({ status: "not_found" });
    expect((await PATCH(jsonRequest("PATCH", { id: 3, ready_to_implement: true }))).status).toBe(409);
    expect((await PATCH(jsonRequest("PATCH", { id: 4, archived: true }))).status).toBe(404);
  });
});

describe("DELETE /api/tickets", () => {
  it("deletes by query-string id", async () => {
    (db.deleteTicket as jest.Mock).mockResolvedValueOnce(true);
    const res = await DELETE(new NextRequest(url("/api/tickets?id=9"), { method: "DELETE" }));
    expect(res.status).toBe(200);
    expect(db.deleteTicket).toHaveBeenCalledWith(9);
  });

  it("returns 400 without a valid id", async () => {
    const res = await DELETE(new NextRequest(url("/api/tickets?id=-1"), { method: "DELETE" }));
    expect(res.status).toBe(400);
  });
});
