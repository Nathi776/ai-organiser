import { db } from "./db";
import type { Extraction } from "./schema";

type SavedTask = Extraction["tasks"][number] & { quote_verified: boolean };

export function saveNote(
  text: string,
  noteDate: string,
  result: { summary: string; tasks: SavedTask[] }
) {
  const insertNote = db.prepare(
    "INSERT INTO notes (text, note_date, summary) VALUES (?, ?, ?)"
  );
  const insertTask = db.prepare(`
    INSERT INTO tasks (note_id, title, project, assigned_to, mentioned_by,
      due_text, source_quote, quote_verified, priority)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // One transaction: either the note and all its tasks save, or nothing does
  return db.transaction(() => {
    const noteId = Number(insertNote.run(text, noteDate, result.summary).lastInsertRowid);
    for (const t of result.tasks) {
      insertTask.run(
        noteId, t.title, t.project, t.assigned_to, t.mentioned_by,
        t.due_text, t.source_quote, t.quote_verified ? 1 : 0, t.priority
      );
    }
    return noteId;
  })();
}

export function listNotes(limit = 10) {
  return db.prepare(`
    SELECT n.id, n.note_date, n.summary, COUNT(t.id) AS task_count
    FROM notes n
    LEFT JOIN tasks t ON t.note_id = n.id
    WHERE TRIM(n.summary) != ''
    GROUP BY n.id
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT ?
  `).all(limit) as Record<string, unknown>[];
}

export function listTasks(status?: string) {
  const sql = `
    SELECT t.*, n.note_date
    FROM tasks t JOIN notes n ON n.id = t.note_id
    ${status ? "WHERE t.status = ?" : ""}
    ORDER BY t.status ASC, t.created_at DESC, t.id DESC
  `;
  return (status ? db.prepare(sql).all(status) : db.prepare(sql).all()) as Record<string, unknown>[];
}

export function updateTask(
  id: number,
  patch: {
    status?: "open" | "done";
    due_date?: string | null;
    assigned_to?: string | null;
    project?: string | null;
    title?: string;
    priority?: "high" | "normal" | "low";
  }
) {
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  if (patch.status !== undefined) { sets.push("status = ?"); vals.push(patch.status); }
  if (patch.due_date !== undefined) { sets.push("due_date = ?"); vals.push(patch.due_date); }
  if (patch.assigned_to !== undefined) { sets.push("assigned_to = ?"); vals.push(patch.assigned_to); }
  if (patch.project !== undefined) { sets.push("project = ?"); vals.push(patch.project); }
  if (patch.title !== undefined) { sets.push("title = ?"); vals.push(patch.title); }
  if (patch.priority !== undefined) { sets.push("priority = ?"); vals.push(patch.priority); }
  if (!sets.length) return false;
  return db.prepare(`UPDATE tasks SET ${sets.join(", ")} WHERE id = ?`).run(...vals, id).changes > 0;
}

export function deleteTask(id: number): boolean {
  return db.prepare("DELETE FROM tasks WHERE id = ?").run(id).changes > 0;
}