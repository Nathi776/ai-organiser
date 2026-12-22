import type { Task } from "./types";

export function filterTasks(tasks: Task[], opts: { owner: string; query: string }): Task[] {
  const query = opts.query.trim().toLowerCase();
  const owner = opts.owner.trim().toLowerCase();

  return tasks.filter((task) => {
    const matchesOwner =
      owner === "all" ||
      (owner === "unassigned"
        ? !task.assigned_to
        : task.assigned_to?.trim().toLowerCase() === owner);
    if (!matchesOwner) return false;
    if (!query) return true;

    return [
      task.title,
      task.project,
      task.assigned_to,
      task.source_quote,
    ].some((value) => value?.toLowerCase().includes(query));
  });
}

export function retainOwnerFilter(tasks: Task[], owner: string): string {
  if (owner === "all" || owner === "unassigned") return owner;
  const normalizedOwner = owner.trim().toLowerCase();
  return tasks.some((task) => task.assigned_to?.trim().toLowerCase() === normalizedOwner)
    ? owner
    : "all";
}
