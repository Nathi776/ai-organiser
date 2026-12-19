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

export function listTasks(status?: string) {
  const sql = `
    SELECT t.*, n.note_date
    FROM tasks t JOIN notes n ON n.id = t.note_id
    ${status ? "WHERE t.status = ?" : ""}
    ORDER BY t.status ASC, t.created_at DESC, t.id DESC
  `;
  return (status ? db.prepare(sql).all(status) : db.prepare(sql).all()) as Record<string, unknown>[];
}

export function setStatus(id: number, status: "open" | "done") {
  return db.prepare("UPDATE tasks SET status = ? WHERE id = ?").run(status, id).changes > 0;
}