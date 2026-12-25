import { describe, it, expect } from "vitest";
import { dueCandidates, isValidIsoDate } from "../src/lib/dates";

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

  it('"in 3 days" and "in 2 weeks" add offsets from the note date', () => {
    expect(dueCandidates("in 3 days", NOTE)[0].date).toBe("2026-12-20");
    expect(dueCandidates("in 2 weeks", NOTE)[0].date).toBe("2026-12-31");
  });

  it('supports "in a week" and number words from one to ten', () => {
    expect(dueCandidates("in a week", NOTE)[0].date).toBe("2026-12-24");
    expect(dueCandidates("in three days", NOTE)[0].date).toBe("2026-12-20");
    expect(dueCandidates("in ten weeks", NOTE)[0].date).toBe("2027-02-25");
  });

  it('does not parse unsupported number words such as "in eleven days"', () => {
    expect(dueCandidates("in eleven days", NOTE)).toEqual([]);
  });

  it('"next week" offers Monday, the same weekday, and Friday', () => {
    const result = dueCandidates("next week", NOTE);
    expect(result.map((candidate) => candidate.date)).toEqual([
      "2026-12-21",
      "2026-12-24",
      "2026-12-25",
    ]);
  });

  it('"next week" on Sunday offers dates in the following calendar week', () => {
    const result = dueCandidates("next week", "2026-12-20");
    expect(result.map((candidate) => candidate.date)).toEqual([
      "2026-12-21",
      "2026-12-25",
      "2026-12-27",
    ]);
  });

  it('"Monday morning", "Friday afternoon", and "by end of day Friday" find weekdays', () => {
    expect(dueCandidates("Monday morning", NOTE)[0].date).toBe("2026-12-21");
    expect(dueCandidates("Friday afternoon", NOTE)[0].date).toBe("2026-12-18");
    expect(dueCandidates("by end of day Friday", NOTE)[0].date).toBe("2026-12-18");
  });

  it('"Friday next week" returns only the Friday of next week', () => {
    const result = dueCandidates("Friday next week", NOTE);
    expect(result.map((candidate) => candidate.date)).toEqual(["2026-12-25"]);
  });

  it('"in 2 weeks on Friday" resolves to the Friday on or after the offset date', () => {
    const result = dueCandidates("in 2 weeks on Friday", NOTE);
    expect(result.map((candidate) => candidate.date)).toEqual(["2027-01-01"]);
  });

  it("does not guess a weekday for unsupported relative phrases", () => {
    expect(dueCandidates("in 2 months on Friday", NOTE)).toEqual([]);
    expect(dueCandidates("in eleven days on Friday", NOTE)).toEqual([]);
  });

  it('"next week" on Monday deduplicates Monday and same-weekday candidates', () => {
    const result = dueCandidates("next week", "2026-12-21");
    expect(result.map((candidate) => candidate.date)).toEqual([
      "2026-12-28",
      "2027-01-01",
    ]);
  });

  it('"end of next week" returns only Friday', () => {
    expect(dueCandidates("end of next week", NOTE).map((candidate) => candidate.date))
      .toEqual(["2026-12-25"]);
  });

  it('"in 8 days" carries the Christmas hint', () => {
    expect(dueCandidates("in 8 days", NOTE)[0].hint).toMatch(/Christmas Day/);
  });

  it('"Monday next week" and "Sunday next week" use the correct weekday offsets', () => {
    expect(dueCandidates("Monday next week", NOTE).map((candidate) => candidate.date))
      .toEqual(["2026-12-21"]);
    expect(dueCandidates("Sunday next week", NOTE).map((candidate) => candidate.date))
      .toEqual(["2026-12-27"]);
  });

  it('"within 3 days" gives the last day of the window with an ambiguity hint', () => {
    const result = dueCandidates("within 3 days", NOTE);
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe("2026-12-20");
    expect(result[0].hint).toMatch(/within/i);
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

describe("isValidIsoDate", () => {
  it("accepts real calendar dates including leap days", () => {
    expect(isValidIsoDate("2026-12-25")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
  });

  it("rejects impossible calendar dates and malformed strings", () => {
    expect(isValidIsoDate("2026-13-45")).toBe(false);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-04-31")).toBe(false);
    expect(isValidIsoDate("2026-00-10")).toBe(false);
    expect(isValidIsoDate("2026-1-5")).toBe(false);
    expect(isValidIsoDate("not-a-date")).toBe(false);
  });
});