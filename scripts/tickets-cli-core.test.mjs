/**
 * @jest-environment node
 */
import {
  CliError,
  formatTimestamp,
  parseArgs,
  runCommand,
  toMysqlDatetime,
} from "./tickets-cli-core.mjs";

const NOW = new Date("2026-12-11T15:04:05.123Z");

function fakeDb(responses) {
  const calls = [];
  const execute = jest.fn(async (sql, params) => {
    calls.push({ sql, params });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return [next, undefined];
  });
  return { execute, calls };
}

describe("timestamps", () => {
  it("uses yyyy-MM-ddTHH:mm:ssZ", () => {
    expect(formatTimestamp(NOW)).toBe("2026-12-11T15:04:05Z");
    expect(toMysqlDatetime(NOW)).toBe("2026-12-11 15:04:05");
  });
});

describe("parseArgs", () => {
  it("parses each command", () => {
    expect(parseArgs(["list-ready"]).command).toBe("list-ready");
    expect(parseArgs(["start", "4"]).id).toBe(4);
    expect(parseArgs(["complete", "4", "--commit", "abc1234", "--notes", "Fixed it"])).toEqual({
      command: "complete",
      id: 4,
      options: { commit: "abc1234", notes: "Fixed it" },
    });
    expect(parseArgs(["block", "4", "--notes", "Too risky"]).options.notes).toBe("Too risky");
  });

  it.each([
    [[]],
    [["frobnicate"]],
    [["start"]],
    [["start", "abc"]],
    [["start", "0"]],
    [["complete", "4", "--notes", "x"]],
    [["complete", "4", "--commit", "abc"]],
    [["block", "4"]],
    [["block", "4", "--notes"]],
  ])("rejects %j", (argv) => {
    expect(() => parseArgs(argv)).toThrow(CliError);
  });
});

describe("list-ready", () => {
  it("returns ready tickets oldest first, mapped to the contract shape", async () => {
    const { execute, calls } = fakeDb([
      [
        {
          id: 2,
          ticket_name: "T",
          ticket_body: "B",
          ticket_type: "feature",
          created_on: "2026-12-01T00:00:00Z",
          created_by: "me@example.com",
        },
      ],
    ]);
    const out = await runCommand(execute, parseArgs(["list-ready"]));
    expect(out).toEqual([
      { id: 2, title: "T", body: "B", type: "feature", createdOn: "2026-12-01T00:00:00Z", createdBy: "me@example.com" },
    ]);
    expect(calls[0].sql).toMatch(
      /ready_to_implement = 1 AND in_progress = 0 AND completed = 0 AND reviewed = 0 AND archived = 0/,
    );
    expect(calls[0].sql).toMatch(/ORDER BY id ASC/);
  });

  it("prints [] with a note when the table is missing", async () => {
    const err = Object.assign(new Error("no table"), { code: "ER_NO_SUCH_TABLE" });
    const { execute } = fakeDb([err]);
    const warn = jest.fn();
    expect(await runCommand(execute, parseArgs(["list-ready"]), { warn })).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/006/));
  });

  it("rethrows other database errors", async () => {
    const { execute } = fakeDb([Object.assign(new Error("boom"), { code: "ECONNREFUSED" })]);
    await expect(runCommand(execute, parseArgs(["list-ready"]))).rejects.toThrow("boom");
  });
});

describe("guarded transitions", () => {
  it("start only from ready, writing the started note", async () => {
    const { execute, calls } = fakeDb([{ affectedRows: 1 }]);
    expect(await runCommand(execute, parseArgs(["start", "4"]), { now: NOW })).toEqual({ ok: true });
    expect(calls[0].sql).toMatch(/SET in_progress = 1, agent_notes = \? WHERE id = \? AND ready_to_implement = 1 AND in_progress = 0/);
    expect(calls[0].params).toEqual(["Started by ticket-support-agent 2026-12-11T15:04:05Z", 4]);
  });

  it("complete only from in progress and leaves in_progress set", async () => {
    const { execute, calls } = fakeDb([{ affectedRows: 1 }]);
    await runCommand(execute, parseArgs(["complete", "4", "--commit", "abc1234,def5678", "--notes", "Done"]), { now: NOW });
    expect(calls[0].sql).toMatch(/SET completed = 1, completed_on = \?, agent_commit = \?, agent_notes = \?/);
    expect(calls[0].sql).not.toMatch(/in_progress = 0/);
    expect(calls[0].sql).toMatch(/AND in_progress = 1 AND completed = 0/);
    expect(calls[0].params).toEqual(["2026-12-11 15:04:05", "abc1234,def5678", "Done", 4]);
  });

  it("block clears ready and in progress, only from ready or in progress", async () => {
    const { execute, calls } = fakeDb([{ affectedRows: 1 }]);
    await runCommand(execute, parseArgs(["block", "4", "--notes", "Ambiguous"]));
    expect(calls[0].sql).toMatch(/SET in_progress = 0, ready_to_implement = 0, ready_on = NULL, agent_notes = \?/);
    expect(calls[0].sql).toMatch(/\(ready_to_implement = 1 OR in_progress = 1\)/);
    expect(calls[0].params).toEqual(["Ambiguous", 4]);
  });

  it("fails on an unknown id", async () => {
    const { execute } = fakeDb([{ affectedRows: 0 }, []]);
    await expect(runCommand(execute, parseArgs(["start", "99"]))).rejects.toThrow("Ticket 99 not found");
  });

  it("fails when the ticket is in the wrong state (no double-processing)", async () => {
    const { execute } = fakeDb([{ affectedRows: 0 }, [{ id: 4 }]]);
    await expect(runCommand(execute, parseArgs(["start", "4"]))).rejects.toThrow(/is not ready/);
  });
});
