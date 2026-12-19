import Database from "better-sqlite3";
import path from "path";

// Reuse one connection across hot reloads in dev
const g = globalThis as unknown as { __db?: Database.Database };

export const db =
  g.__db ?? new Database(path.join(process.cwd(), "organiser.db"));
g.__db = db;

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    note_date TEXT NOT NULL,          -- YYYY-MM-DD, when the note was written
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    project TEXT,
    assigned_to TEXT,
    mentioned_by TEXT,
    due_text TEXT,                    -- raw phrase from the notes
    due_date TEXT,                    -- only set once the user confirms (session 3)
    source_quote TEXT NOT NULL,
    quote_verified INTEGER NOT NULL,
    priority TEXT NOT NULL DEFAULT 'normal',
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);