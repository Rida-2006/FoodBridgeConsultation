import { describe, expect, it } from "vitest";
import { nextWeekdays, torontoInstant } from "@/lib/time";

describe("consultation times", () => {
  it("maps 9:00 Toronto in winter to 14:00 UTC", () => {
    expect(torontoInstant("2026-12-01", 9).toISOString()).toBe("2026-12-01T14:00:00.000Z");
  });
  it("maps 9:00 Toronto in summer to 13:00 UTC", () => {
    expect(torontoInstant("2026-07-01", 9).toISOString()).toBe("2026-07-01T13:00:00.000Z");
  });
  it("offers only weekdays", () => {
    const days = nextWeekdays(5, new Date("2026-11-28T15:00:00Z")); // Saturday
    expect(days[0]).toBe("2026-11-30");
    expect(days).not.toContain("2026-11-29");
  });
});
