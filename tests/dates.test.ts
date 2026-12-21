import { describe, it, expect } from "vitest";
import { dueCandidates } from "../src/lib/dates";

// 17 Dec 2026 is a Thursday
const NOTE = "2026-12-17";

describe("dueCandidates", () => {
  it('"next Friday" gives 18 Dec and 25 Dec, and 25 Dec has a Christmas hint', () => {
    const result = dueCandidates("next Friday", NOTE);
    expect(result).toHaveLength(2);
    expect(result[0].date).toBe("2026-12-18");
    expect(result[0].label).toMatch(/Fri 18 Dec/);
    expect(result[0].hint).toBeUndefined();
    expect(result[1].date).toBe("2026-12-25");
    expect(result[1].label).toMatch(/Fri 25 Dec/);
    expect(result[1].hint).toMatch(/Christmas Day/);
  });

  it('"Wednesday" gives one date: 23 Dec', () => {
    const result = dueCandidates("Wednesday", NOTE);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-12-23");
  });

  it('"by Wednesday" still finds the weekday inside a sentence', () => {
    expect(dueCandidates("by Wednesday", NOTE)[0].date).toBe("2026-12-23");
  });

  it('"before the 30th" gives 30 Dec plus the "before" hint', () => {
    const result = dueCandidates("before the 30th", NOTE);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-12-30");
    expect(result[0].hint).toMatch(/before/i);
  });

  it('"Thursday" on a Thursday returns today', () => {
    const result = dueCandidates("Thursday", NOTE);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-12-17");
  });

  it('"next Thursday" on a Thursday returns only the following week', () => {
    const result = dueCandidates("next Thursday", NOTE);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-12-24");
  });

  it('"today" and "tomorrow"', () => {
    expect(dueCandidates("today", NOTE)[0].date).toBe("2026-12-17");
    expect(dueCandidates("tomorrow", NOTE)[0].date).toBe("2026-12-18");
  });

  it('"end of month" gives 31 Dec', () => {
    expect(dueCandidates("end of month", NOTE)[0].date).toBe("2026-12-31");
  });

  it('"15 January" rolls into next year and shows the year in the label', () => {
    const result = dueCandidates("15 January", NOTE);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2027-01-15");
    expect(result[0].label).toMatch(/Jan 2027/);
  });

  it('"the 30th" rolls to next month when the note is written after the 30th', () => {
    expect(dueCandidates("the 30th", "2026-12-31")[0].date).toBe("2027-01-30");
  });

  it('"25 December" gets the Christmas hint', () => {
    expect(dueCandidates("25 December", NOTE)[0].hint).toMatch(/Christmas Day/);
  });

  it("null gives an empty list", () => {
    expect(dueCandidates(null, NOTE)).toEqual([]);
  });

  it("gibberish gives an empty list", () => {
    expect(dueCandidates("asdf qwer zxcv", NOTE)).toEqual([]);
  });

  it('"31 February" gives an empty list', () => {
    expect(dueCandidates("31 February", NOTE)).toEqual([]);
  });
});