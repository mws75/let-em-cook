import {
  canToggleReady,
  getTicketStage,
  isTicketReady,
  matchesTicketFilter,
} from "./tickets";

const flags = (over = {}) => ({
  ready_to_implement: false,
  in_progress: false,
  completed: false,
  reviewed: false,
  archived: false,
  ...over,
});

describe("ticket stage helpers", () => {
  it("ready only while flagged and not started", () => {
    expect(isTicketReady(flags({ ready_to_implement: true }))).toBe(true);
    expect(isTicketReady(flags({ ready_to_implement: true, in_progress: true }))).toBe(false);
    expect(isTicketReady(flags({ ready_to_implement: true, archived: true }))).toBe(false);
  });

  it("stage is the first true of reviewed, completed, in_progress, ready, open", () => {
    expect(getTicketStage(flags())).toBe("open");
    expect(getTicketStage(flags({ ready_to_implement: true }))).toBe("ready");
    expect(getTicketStage(flags({ ready_to_implement: true, in_progress: true }))).toBe("in_progress");
    expect(getTicketStage(flags({ in_progress: true, completed: true }))).toBe("completed");
    expect(getTicketStage(flags({ in_progress: true, completed: true, reviewed: true }))).toBe("reviewed");
  });

  it("archived tickets only match the archived filter", () => {
    const t = flags({ archived: true, ready_to_implement: true });
    expect(matchesTicketFilter(t, "archived")).toBe(true);
    expect(matchesTicketFilter(t, "all")).toBe(false);
    expect(matchesTicketFilter(t, "ready")).toBe(false);
  });

  it("ready tickets are not counted as open", () => {
    const t = flags({ ready_to_implement: true });
    expect(matchesTicketFilter(t, "ready")).toBe(true);
    expect(matchesTicketFilter(t, "open")).toBe(false);
  });

  it("Ready button only before work has started", () => {
    expect(canToggleReady(flags({ ready_to_implement: true }))).toBe(true);
    expect(canToggleReady(flags({ in_progress: true }))).toBe(false);
  });
});
