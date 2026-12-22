import { describe, expect, it } from "vitest";
import type { Task } from "../src/lib/types";
import { filterTasks, retainOwnerFilter } from "../src/lib/filter";

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 1,
    title: "Prepare invoice",
    project: "Mokoena",
    assigned_to: "Thabo",
    mentioned_by: null,
    due_text: null,
    due_date: null,
    source_quote: "Thabo will prepare the invoice.",
    quote_verified: 1,
    status: "open",
    note_date: "2026-12-22",
    candidates: [],
    priority: "normal",
    ...overrides,
  };
}

describe("filterTasks", () => {
  const tasks = [
    makeTask({ id: 1, title: "Prepare invoice", assigned_to: "Thabo" }),
    makeTask({
      id: 2,
      title: "Send proposal",
      project: "Acme",
      assigned_to: "Lerato",
      source_quote: "The Acme proposal needs sending.",
    }),
    makeTask({
      id: 3,
      title: "Book venue",
      project: null,
      assigned_to: null,
      source_quote: "Find a venue for the launch.",
    }),
  ];

  it('"all" returns every task', () => {
    expect(filterTasks(tasks, { owner: "all", query: "" })).toEqual(tasks);
  });

  it('"unassigned" returns only tasks with a null owner', () => {
    expect(filterTasks(tasks, { owner: "unassigned", query: "" })).toEqual([tasks[2]]);
  });

  it('"unassigned" also includes tasks with an empty owner', () => {
    const emptyOwner = makeTask({ id: 4, assigned_to: "" });
    expect(filterTasks([emptyOwner], { owner: "unassigned", query: "" })).toEqual([emptyOwner]);
  });

  it("matches owner names without case sensitivity", () => {
    expect(filterTasks(tasks, { owner: "thABo", query: "" })).toEqual([tasks[0]]);
  });

  it("searches title, project, owner, and source quote without case sensitivity", () => {
    expect(filterTasks(tasks, { owner: "all", query: "INVOICE" })).toEqual([tasks[0]]);
    expect(filterTasks(tasks, { owner: "all", query: " acme " })).toEqual([tasks[1]]);
    expect(filterTasks(tasks, { owner: "all", query: "lerato" })).toEqual([tasks[1]]);
    expect(filterTasks(tasks, { owner: "all", query: "launch" })).toEqual([tasks[2]]);
  });

  it("applies owner and query filters together", () => {
    expect(filterTasks(tasks, { owner: "thabo", query: "invoice" })).toEqual([tasks[0]]);
    expect(filterTasks(tasks, { owner: "thabo", query: "proposal" })).toEqual([]);
  });

  it("an empty or whitespace-only query matches every task for the owner", () => {
    expect(filterTasks(tasks, { owner: "all", query: "" })).toEqual(tasks);
    expect(filterTasks(tasks, { owner: "all", query: "   " })).toEqual(tasks);
  });

  it("retains a selected owner that still has tasks, ignoring case", () => {
    expect(retainOwnerFilter(tasks, "thabo")).toBe("thabo");
  });

  it("falls back to all when the selected owner no longer has tasks", () => {
    expect(retainOwnerFilter(tasks, "Sipho")).toBe("all");
  });
});
