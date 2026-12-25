import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/extract/route";
import { extract } from "@/lib/extract";
import { saveNote } from "@/lib/store";

vi.mock("@/lib/extract", () => ({
  extract: vi.fn(),
}));

vi.mock("@/lib/store", () => ({
  saveNote: vi.fn(),
}));

describe("extract route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await POST(
      new Request("http://localhost/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{oops",
      })
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid JSON body" });
    expect(extract).not.toHaveBeenCalled();
  });

  it("returns 400 for a non-object JSON body", async () => {
    const response = await POST(
      new Request("http://localhost/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "[]",
      })
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Request body must be a JSON object" });
    expect(extract).not.toHaveBeenCalled();
  });

  it("falls back to today when note_date is an impossible calendar date", async () => {
    vi.mocked(extract).mockResolvedValue({ summary: "Test", tasks: [] });

    const response = await POST(
      new Request("http://localhost/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Just a note", note_date: "2026-13-45" }),
      })
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as { note_date: string };
    expect(data.note_date).not.toBe("2026-13-45");
    expect(data.note_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(saveNote).not.toHaveBeenCalled();
  });
});
