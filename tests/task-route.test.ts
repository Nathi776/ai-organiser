import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, PATCH } from "../src/app/api/tasks/[id]/route";
import { deleteTask, updateTask } from "@/lib/store";

vi.mock("@/lib/store", () => ({
  deleteTask: vi.fn(),
  updateTask: vi.fn(),
}));

const params = { params: Promise.resolve({ id: "42" }) };

function patch(body: unknown) {
  return PATCH(
    new Request("http://localhost/api/tasks/42", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    params
  );
}

describe("task route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("accepts a valid title", async () => {
    vi.mocked(updateTask).mockReturnValue(true);

    const response = await patch({ title: "Hello" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(updateTask).toHaveBeenCalledWith(42, { title: "Hello" });
  });

  it("rejects empty and non-string titles", async () => {
    expect((await patch({ title: "   " })).status).toBe(400);
    expect((await patch({ title: 42 })).status).toBe(400);
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("accepts a trimmed project name", async () => {
    vi.mocked(updateTask).mockReturnValue(true);

    const response = await patch({ project: "  Mokoena  " });

    expect(response.status).toBe(200);
    expect(updateTask).toHaveBeenCalledWith(42, { project: "Mokoena" });
  });

  it("clears an empty or whitespace-only project name", async () => {
    vi.mocked(updateTask).mockReturnValue(true);

    expect((await patch({ project: "" })).status).toBe(200);
    expect(updateTask).toHaveBeenNthCalledWith(1, 42, { project: null });

    expect((await patch({ project: "   " })).status).toBe(200);
    expect(updateTask).toHaveBeenNthCalledWith(2, 42, { project: null });
  });

  it("rejects non-string project values", async () => {
    const response = await patch({ project: 42 });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "project must be text or null" });
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("limits project names to 80 characters", async () => {
    vi.mocked(updateTask).mockReturnValue(true);
    const project = "x".repeat(90);

    const response = await patch({ project });

    expect(response.status).toBe(200);
    expect(updateTask).toHaveBeenCalledWith(42, { project: "x".repeat(80) });
  });

  it('accepts "normal" priority and rejects unknown priorities', async () => {
    vi.mocked(updateTask).mockReturnValue(true);

    const normalResponse = await patch({ priority: "normal" });
    expect(normalResponse.status).toBe(200);
    expect(updateTask).toHaveBeenCalledWith(42, { priority: "normal" });

    const urgentResponse = await patch({ priority: "urgent" });
    expect(urgentResponse.status).toBe(400);
    expect(await urgentResponse.json()).toEqual({
      error: "priority must be high, normal, or low",
    });
  });

  it("rejects impossible and non-string due_date values", async () => {
    for (const value of ["2026-13-45", "2026-02-29", 20261225]) {
      const response = await patch({ due_date: value });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        error: "due_date must be a valid YYYY-MM-DD date or null",
      });
    }
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("accepts a real due_date and null", async () => {
    vi.mocked(updateTask).mockReturnValue(true);

    expect((await patch({ due_date: "2026-12-25" })).status).toBe(200);
    expect(updateTask).toHaveBeenNthCalledWith(1, 42, { due_date: "2026-12-25" });

    expect((await patch({ due_date: null })).status).toBe(200);
    expect(updateTask).toHaveBeenNthCalledWith(2, 42, { due_date: null });
  });

  it("returns 400 for malformed or non-object JSON bodies", async () => {
    const malformed = await PATCH(
      new Request("http://localhost/api/tasks/42", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "{bad json",
      }),
      params
    );
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toEqual({ error: "Invalid JSON body" });

    const nonObject = await PATCH(
      new Request("http://localhost/api/tasks/42", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: "null",
      }),
      params
    );
    expect(nonObject.status).toBe(400);
    expect(await nonObject.json()).toEqual({ error: "Request body must be a JSON object" });
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("returns 404 when deleting the same task a second time", async () => {
    vi.mocked(deleteTask).mockReturnValueOnce(true).mockReturnValueOnce(false);

    const request = () => DELETE(
      new Request("http://localhost/api/tasks/42", { method: "DELETE" }),
      params
    );
    const firstResponse = await request();
    const secondResponse = await request();

    expect(firstResponse.status).toBe(200);
    expect(await firstResponse.json()).toEqual({ ok: true });
    expect(secondResponse.status).toBe(404);
    expect(await secondResponse.json()).toEqual({ error: "not found" });
    expect(deleteTask).toHaveBeenNthCalledWith(1, 42);
    expect(deleteTask).toHaveBeenNthCalledWith(2, 42);
  });
});
