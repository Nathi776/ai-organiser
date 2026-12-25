import { describe, expect, it } from "vitest";
import { pickToday } from "../src/lib/today";

describe("pickToday", () => {
  it("reports an unconfirmed deadline wording instead of saying no deadline set", () => {
    const picks = pickToday(
      [
        {
          id: 1,
          title: "Send the quote to Lerato",
          assigned_to: "Sipho",
          due_date: null,
          due_text: "Wednesday",
          priority: "normal",
          status: "open",
        },
      ],
      "2026-12-25"
    );

    expect(picks[0].reasons).toContain('Deadline not confirmed ("Wednesday")');
    expect(picks[0].reasons).not.toContain("No deadline set");
  });

  it('says "No deadline set" when neither due_date nor due_text is present', () => {
    const picks = pickToday(
      [
        {
          id: 2,
          title: "Tidy backlog",
          assigned_to: "Sipho",
          due_date: null,
          due_text: null,
          priority: "normal",
          status: "open",
        },
      ],
      "2026-12-25"
    );

    expect(picks[0].reasons).toContain("No deadline set");
  });

  it("uses the confirmed due_date when present", () => {
    const picks = pickToday(
      [
        {
          id: 3,
          title: "Send invoice",
          assigned_to: "Sipho",
          due_date: "2026-12-25",
          due_text: "next Friday",
          priority: "normal",
          status: "open",
        },
      ],
      "2026-12-25"
    );

    expect(picks[0].reasons).toContain("Due today");
  });
});
