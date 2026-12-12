/**
 * @jest-environment node
 */
jest.mock("./connection", () => ({
  executeQuery: jest.fn(),
  withTransaction: jest.fn(),
}));

import { executeQuery } from "./connection";
import {
  buildTicketUpdate,
  createTicket,
  deleteTicket,
  getTickets,
  updateTicket,
} from "./tickets";

const mockQuery = executeQuery as jest.Mock;

const row = (over: Record<string, unknown> = {}) => ({
  id: 7,
  ticket_name: "Broken button",
  ticket_body: "It does nothing",
  ticket_type: "bug",
  ready_to_implement: 0,
  in_progress: 0,
  completed: 0,
  reviewed: 0,
  archived: 0,
  created_on: "2026-12-11T10:00:00Z",
  created_by: "admin@example.com",
  ready_on: null,
  completed_on: null,
  archived_on: null,
  agent_notes: null,
  agent_commit: null,
  ...over,
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("getTickets", () => {
  it("maps TINYINT flags to booleans", async () => {
    mockQuery.mockResolvedValueOnce([row({ ready_to_implement: 1, archived: 1 })]);
    const [t] = await getTickets();
    expect(t.ready_to_implement).toBe(true);
    expect(t.archived).toBe(true);
    expect(t.in_progress).toBe(false);
    expect(mockQuery.mock.calls[0][0]).toMatch(/FROM ltc_tickets ORDER BY id DESC/);
  });
});

describe("createTicket", () => {
  it("inserts with parameters and reads the row back", async () => {
    mockQuery
      .mockResolvedValueOnce({ insertId: 7, affectedRows: 1 })
      .mockResolvedValueOnce([row()]);
    const t = await createTicket({
      ticket_name: "Broken button",
      ticket_body: "It does nothing",
      ticket_type: "bug",
      created_by: "admin@example.com",
    });
    expect(t.id).toBe(7);
    expect(mockQuery.mock.calls[0][1]).toEqual([
      "Broken button",
      "It does nothing",
      "bug",
      "admin@example.com",
    ]);
  });
});

describe("buildTicketUpdate", () => {
  it("only sets the fields that were sent", () => {
    const { sets, params, guard } = buildTicketUpdate({ ticket_name: "New" });
    expect(sets).toEqual(["ticket_name = ?"]);
    expect(params).toEqual(["New"]);
    expect(guard).toBeNull();
  });

  it("marking ready sets ready_on and guards on not-started", () => {
    const { sets, guard } = buildTicketUpdate({ ready_to_implement: true });
    expect(sets).toEqual(["ready_to_implement = 1", "ready_on = UTC_TIMESTAMP()"]);
    expect(guard).toBe(
      "in_progress = 0 AND completed = 0 AND reviewed = 0 AND archived = 0",
    );
  });

  it("unmarking ready clears ready_on", () => {
    expect(buildTicketUpdate({ ready_to_implement: false }).sets).toEqual([
      "ready_to_implement = 0",
      "ready_on = NULL",
    ]);
  });

  it("checking a later stage sets the earlier ones (waterfall)", () => {
    const [set] = buildTicketUpdate({ reviewed: true }).sets;
    expect(set).toMatch(/in_progress = 1, completed = 1, reviewed = 1/);
    expect(set).toMatch(/completed_on = COALESCE\(completed_on, UTC_TIMESTAMP\(\)\)/);
  });

  it("unchecking an earlier stage clears the later ones", () => {
    expect(buildTicketUpdate({ in_progress: false }).sets[0]).toBe(
      "in_progress = 0, completed = 0, reviewed = 0, completed_on = NULL",
    );
    expect(buildTicketUpdate({ completed: false }).sets[0]).toBe(
      "completed = 0, reviewed = 0, completed_on = NULL",
    );
  });

  it("archiving stamps archived_on", () => {
    expect(buildTicketUpdate({ archived: true }).sets).toEqual([
      "archived = 1",
      "archived_on = UTC_TIMESTAMP()",
    ]);
  });

  it("rejects more than one stage flag", () => {
    expect(() => buildTicketUpdate({ in_progress: true, completed: true })).toThrow();
  });
});

describe("updateTicket", () => {
  it("runs one parameterized UPDATE and returns the fresh row", async () => {
    mockQuery
      .mockResolvedValueOnce({ affectedRows: 1 })
      .mockResolvedValueOnce([row({ ready_to_implement: 1 })]);
    const result = await updateTicket(7, { ready_to_implement: true });
    expect(result.status).toBe("ok");
    const [sql, params] = mockQuery.mock.calls[0];
    expect(sql).toMatch(/UPDATE ltc_tickets SET [\s\S]* WHERE id = \? AND in_progress = 0/);
    expect(params).toEqual([7]);
  });

  it("returns conflict when the guard blocks the update", async () => {
    mockQuery
      .mockResolvedValueOnce({ affectedRows: 0 })
      .mockResolvedValueOnce([row({ in_progress: 1 })]);
    const result = await updateTicket(7, { ready_to_implement: true });
    expect(result.status).toBe("conflict");
  });

  it("returns not_found for an unknown id", async () => {
    mockQuery.mockResolvedValueOnce({ affectedRows: 0 }).mockResolvedValueOnce([]);
    expect((await updateTicket(99, { archived: true })).status).toBe("not_found");
  });
});

describe("deleteTicket", () => {
  it("reports whether a row was deleted", async () => {
    mockQuery.mockResolvedValueOnce({ affectedRows: 1 });
    expect(await deleteTicket(7)).toBe(true);
    expect(mockQuery).toHaveBeenCalledWith("DELETE FROM ltc_tickets WHERE id = ?", [7]);
  });
});
