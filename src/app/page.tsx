"use client";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { filterTasks, retainOwnerFilter } from "@/lib/filter";
import type { NoteSummary, Task } from "@/lib/types";
type TodayPick = {
  id: number; title: string; assigned_to: string | null; due_date: string | null;
  priority: string; reasons: string[];
};
type PatchTask = (id: number, body: object) => Promise<void>;
type LoadTasks = () => Promise<void>;
type ReportError = (message: string) => void;

function InlineTextForm({ initialValue = "", placeholder, buttonLabel, className = "ml-7", autoFocus = false, onSave, onCancel }: {
  initialValue?: string;
  placeholder: string;
  buttonLabel: string;
  className?: string;
  autoFocus?: boolean;
  onSave: (value: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  return (
    <form
      className={`${className} flex flex-wrap items-center gap-2`}
      onSubmit={(e) => { e.preventDefault(); void onSave(value.trim()); }}
    >
      <input
        autoFocus={autoFocus}
        value={value} onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && onCancel) onCancel();
        }}
        placeholder={placeholder}
        className="min-w-0 rounded border border-gray-300 px-2 py-1 text-sm"
      />
      <button className="rounded border border-blue-500 px-2 py-1 text-sm text-blue-700 hover:bg-blue-50">
        {buttonLabel}
      </button>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-gray-300 px-2 py-1 text-sm text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
      )}
    </form>
  );
}

const JSON_HEADERS = { "Content-Type": "application/json" };

function todayStr() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function subscribeToToday() {
  return () => {};
}

function useTodayDate() {
  return useSyncExternalStore(subscribeToToday, todayStr, () => "");
}

function subscribeToSpeaker(onChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === "speaker" || event.key === null) onChange();
  };
  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

function getSavedSpeaker() {
  try {
    return localStorage.getItem("speaker") ?? "";
  } catch (error) {
    console.error("Could not read the saved speaker name.", error);
    return "";
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong";
}

function Card({ t, patch, load, onError }: {
  t: Task;
  patch: PatchTask;
  load: LoadTasks;
  onError: ReportError;
}) {
  const priorityId = useId();
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(t.title);
  const [editingOwner, setEditingOwner] = useState(false);
  const [editingDate, setEditingDate] = useState(false);
  const [editingProject, setEditingProject] = useState(false);

  async function runPatch(body: object) {
    try {
      await patch(t.id, body);
      onError("");
      return true;
    } catch (error) {
      onError(errorMessage(error));
      return false;
    }
  }

  async function saveTitle() {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === t.title || await runPatch({ title: trimmed })) {
      setEditing(false);
    }
  }

  function cancelEdit() {
    setTitleDraft(t.title);
    setEditing(false);
  }

  async function removeTask() {
    try {
      const response = await fetch(`/api/tasks/${t.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not delete task");
      onError("");
      await load();
    } catch (error) {
      onError(errorMessage(error));
    }
  }

  return (
    <li className="rounded-lg border border-gray-300 p-3 space-y-2">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          aria-label={`Mark "${t.title}" as ${t.status === "done" ? "open" : "done"}`}
          className="mt-1.5 h-4 w-4"
          checked={t.status === "done"}
          onChange={(e) => void runPatch({ status: e.target.checked ? "done" : "open" })}
        />

        <div className="min-w-0 flex-1 space-y-1">
          {editing ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void saveTitle();
                if (e.key === "Escape") cancelEdit();
              }}
              className="w-full rounded border border-blue-400 px-2 py-1 font-medium"
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <p className={`break-words font-medium ${t.status === "done" ? "line-through text-gray-500" : ""}`}>
                {t.title}
              </p>
              {t.status === "open" && t.priority !== "normal" && (
                <span
                  className={
                    t.priority === "high"
                      ? "rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700"
                      : "rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600"
                  }
                >
                  {t.priority === "high" ? "High" : "Low"}
                </span>
              )}
              {t.status === "open" && (
                <button
                  onClick={() => {
                    setTitleDraft(t.title);
                    setEditing(true);
                  }}
                  className="text-xs text-blue-600 hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-gray-600">
            <p>
              {t.assigned_to ? `Owner: ${t.assigned_to}` : "⚠ No owner"}
              {t.mentioned_by ? ` · raised by ${t.mentioned_by}` : ""}
              {t.due_date ? ` · due ${t.due_date}` : ""}
            </p>
            {t.status === "open" && t.assigned_to && !editingOwner && (
              <button
                onClick={() => setEditingOwner(true)}
                className="text-xs text-blue-600 hover:underline"
              >
                Change owner
              </button>
            )}
            {t.status === "open" && t.due_date && !editingDate && (
              <button
                onClick={() => setEditingDate(true)}
                className="text-xs text-blue-600 hover:underline"
              >
                Change date
              </button>
            )}
          </div>
          {editingOwner && (
            <InlineTextForm
              autoFocus
              initialValue={t.assigned_to ?? ""}
              placeholder="Owner name (blank to clear)"
              buttonLabel="Save"
              className="ml-0"
              onSave={async (assigned_to) => {
                if (await runPatch({ assigned_to })) setEditingOwner(false);
              }}
              onCancel={() => setEditingOwner(false)}
            />
          )}
          {editingDate && t.due_date && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                autoFocus
                aria-label="Change due date"
                defaultValue={t.due_date}
                className="rounded border border-gray-300 px-2 py-1 text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditingDate(false);
                }}
                onChange={(e) => {
                  if (!e.target.value) return;
                  void runPatch({ due_date: e.target.value }).then((ok) => {
                    if (ok) setEditingDate(false);
                  });
                }}
              />
              <button
                type="button"
                onClick={() => {
                  void runPatch({ due_date: null }).then((ok) => {
                    if (ok) setEditingDate(false);
                  });
                }}
                className="rounded border border-gray-300 px-2 py-1 text-sm text-gray-700 hover:bg-gray-50"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setEditingDate(false)}
                className="rounded border border-gray-300 px-2 py-1 text-sm text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <p className={t.project ? "text-gray-600" : "text-gray-400"}>
              {t.project ? `Project: ${t.project}` : "No project"}
            </p>
            {!editingProject && (
              <button
                onClick={() => setEditingProject(true)}
                className="text-xs text-blue-600 hover:underline"
              >
                {t.project ? "Edit" : "Set project"}
              </button>
            )}
          </div>
          {editingProject && (
            <InlineTextForm
              autoFocus
              initialValue={t.project ?? ""}
              placeholder="Project name"
              buttonLabel="Save"
              className="ml-0"
              onSave={async (project) => {
                if (await runPatch({ project })) setEditingProject(false);
              }}
              onCancel={() => setEditingProject(false)}
            />
          )}

          <p className="break-words text-sm italic text-gray-500">&ldquo;{t.source_quote}&rdquo;</p>

          {!t.quote_verified && (
            <p className="text-sm text-red-600">⚠ Quote not found in the notes. Check this task.</p>
          )}

          {t.status === "open" && (
            <div className="pt-1">
              <label htmlFor={priorityId} className="text-xs text-gray-500 mr-2">Priority:</label>
              <select
                id={priorityId}
                value={t.priority}
                onChange={(e) =>
                  void runPatch({ priority: e.target.value as "high" | "normal" | "low" })
                }
                className="rounded border border-gray-300 px-2 py-0.5 text-sm"
              >
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </select>
            </div>
          )}
        </div>

        <button
          onClick={() => {
            if (window.confirm("Delete this task?")) void removeTask();
          }}
          className="text-gray-400 hover:text-red-600 text-sm leading-none"
          aria-label="Delete task"
          title="Delete task"
        >
          ✕
        </button>
      </div>

      {t.status === "open" && !t.due_date && (
        <div className="ml-7 space-y-1">
          <p className="text-sm">
            {t.due_text ? (
              <>They said <b>&ldquo;{t.due_text}&rdquo;</b>. Which date?</>
            ) : (
              "No deadline mentioned."
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {t.candidates.map((c) => (
              <button
                key={c.date}
                title={c.hint}
                onClick={() => void runPatch({ due_date: c.date })}
                className="rounded border border-blue-500 px-2 py-1 text-sm text-blue-700 hover:bg-blue-50"
              >
                {c.label}{c.hint ? " ⚠" : ""}
              </button>
            ))}
            <input
              type="date"
              aria-label="Pick a date"
              className="rounded border border-gray-300 px-2 py-1 text-sm"
              onChange={(e) => e.target.value && void runPatch({ due_date: e.target.value })}
            />
          </div>
          {t.candidates.some((c) => c.hint) && (
            <p className="text-xs text-amber-700">
              {t.candidates
                .filter((c) => c.hint)
                .map((c) => `${c.label}: ${c.hint}`)
                .join(" | ")}
            </p>
          )}
        </div>
      )}

      {t.status === "open" && !t.assigned_to && (
        <InlineTextForm
          placeholder="Who owns this?"
          buttonLabel="Assign"
          onSave={async (name) => {
            if (name) await runPatch({ assigned_to: name });
          }}
        />
      )}
    </li>
  );
}

function Section({ title, items, patch, load, onError }: {
  title: string;
  items: Task[];
  patch: PatchTask;
  load: LoadTasks;
  onError: ReportError;
}) {
  return items.length ? (
    <section className="space-y-2">
      <h2 className="font-semibold">{title} ({items.length})</h2>
      <ul className="space-y-2">
        {items.map((t) => (
          <Card key={t.id} t={t} patch={patch} load={load} onError={onError} />
        ))}
      </ul>
    </section>
  ) : null;
}

export default function Home() {
  const today = useTodayDate();
  const savedSpeaker = useSyncExternalStore(subscribeToSpeaker, getSavedSpeaker, () => "");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [recentNotes, setRecentNotes] = useState<NoteSummary[]>([]);
  const [latestSummary, setLatestSummary] = useState<{ summary: string; note_date: string } | null>(null);
  const [notes, setNotes] = useState("");
  const [selectedNoteDate, setSelectedNoteDate] = useState<string | null>(null);
  const noteDate = selectedNoteDate ?? today;
  const [owner, setOwner] = useState("all");
  const [query, setQuery] = useState("");
  const [speakerOverride, setSpeakerOverride] = useState<string | null>(null);
  const speaker = speakerOverride ?? savedSpeaker;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [picks, setPicks] = useState<TodayPick[] | null>(null);
  const picksOpenRef = useRef(false);

  const load = useCallback(async () => {
    const requests = [
      fetch("/api/tasks"),
      fetch("/api/notes"),
      ...(picksOpenRef.current ? [fetch(`/api/today?date=${todayStr()}`)] : []),
    ];
    const [tasksRes, notesRes, todayRes] = await Promise.all(requests);
    if (!tasksRes.ok) {
      const data = await tasksRes.json() as { error?: string };
      throw new Error(data.error ?? "Could not load tasks");
    }
    if (!notesRes.ok) {
      const data = await notesRes.json() as { error?: string };
      throw new Error(data.error ?? "Could not load recent notes");
    }
    const [taskData, noteData] = await Promise.all([
      tasksRes.json() as Promise<Task[]>,
      notesRes.json() as Promise<NoteSummary[]>,
    ]);
    setTasks(taskData);
    setRecentNotes(noteData);
    setOwner((current) => retainOwnerFilter(taskData, current));
    if (todayRes) {
      const todayData = await todayRes.json();
      if (todayRes.ok) setPicks(todayData as TodayPick[]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/tasks"), fetch("/api/notes")])
      .then(async ([tasksRes, notesRes]) => {
        if (!tasksRes.ok) {
          const data = await tasksRes.json() as { error?: string };
          throw new Error(data.error ?? "Could not load tasks");
        }
        if (!notesRes.ok) {
          const data = await notesRes.json() as { error?: string };
          throw new Error(data.error ?? "Could not load recent notes");
        }
        return await Promise.all([
          tasksRes.json() as Promise<Task[]>,
          notesRes.json() as Promise<NoteSummary[]>,
        ]);
      })
      .then(([taskData, noteData]) => {
        if (active) {
          setTasks(taskData);
          setRecentNotes(noteData);
          setOwner((current) => retainOwnerFilter(taskData, current));
        }
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      });
    return () => { active = false; };
  }, []);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/extract", {
        method: "POST", headers: JSON_HEADERS,
        body: JSON.stringify({ notes, note_date: noteDate, speaker }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Something went wrong");
      const summaryText = typeof data.summary === "string" ? data.summary.trim() : "";
      setLatestSummary(
        summaryText ? { summary: summaryText, note_date: data.note_date ?? noteDate } : null
      );
      if (!data.tasks.length) {
        setError("No action items found in those notes.");
      } else {
        setNotes("");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: number, body: object) {
    const response = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Could not update task");
    await load();
  }

  async function showToday() {
    const r = await fetch(`/api/today?date=${todayStr()}`);
    const data = await r.json();
    if (!r.ok) throw new Error(data.error ?? "Could not load today's picks");
    picksOpenRef.current = true;
    setPicks(data);
  }

  async function handleShowToday() {
    setError("");
    try {
      await showToday();
    } catch (error) {
      setError(errorMessage(error));
    }
  }

  const ownerNames = tasks.reduce<string[]>((names, task) => {
    const name = task.assigned_to?.trim();
    if (name && !names.some((existing) => existing.toLowerCase() === name.toLowerCase())) {
      names.push(name);
    }
    return names;
  }, []).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  const visible = filterTasks(tasks, { owner, query });
  const open = visible.filter((t) => t.status === "open");
  const attention = open.filter((t) => !t.due_date || !t.assigned_to);
  const ready = open.filter((t) => t.due_date && t.assigned_to);
  const done = visible.filter((t) => t.status === "done");
  const activeSummary = latestSummary ?? (
    recentNotes[0] ? { summary: recentNotes[0].summary, note_date: recentNotes[0].note_date } : null
  );
  const previousNotes =
    activeSummary &&
    recentNotes[0] &&
    recentNotes[0].summary.trim() === activeSummary.summary &&
    recentNotes[0].note_date === activeSummary.note_date
      ? recentNotes.slice(1)
      : recentNotes;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">AI Organiser</h1>

      <div className="space-y-2">
        <textarea
          aria-label="Notes"
          className="h-36 w-full rounded-lg border border-gray-300 p-3"
          placeholder="Paste meeting notes, a voice-note transcript, anything messy…"
          value={notes} onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-3">
          <label className="text-sm">
            Your name{" "}
            <input
              value={speaker}
              onChange={(e) => {
                setSpeakerOverride(e.target.value);
                try { localStorage.setItem("speaker", e.target.value); } catch (e) { console.error("Could not save the speaker name.", e); }
              }}
              placeholder="optional"
              className="w-28 rounded border border-gray-300 px-2 py-1"
            />
          </label>
          <label className="text-sm">
            Notes written on{" "}
            <input
              type="date" value={noteDate} onChange={(e) => setSelectedNoteDate(e.target.value)}
              className="rounded border border-gray-300 px-2 py-1"
            />
          </label>
          <button
            onClick={submit} disabled={busy || !notes.trim() || !noteDate}
            className="ml-auto rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {busy ? "Reading…" : "Extract tasks"}
          </button>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {activeSummary && (
        <section className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-gray-800">Latest note summary</h2>
            <span className="text-xs text-gray-500">{activeSummary.note_date}</span>
          </div>
          <p className="break-words text-gray-700">{activeSummary.summary}</p>
          {previousNotes.length > 0 && (
            <details className="pt-1">
              <summary className="cursor-pointer text-xs text-blue-700 hover:underline">
                Previous notes ({previousNotes.length})
              </summary>
              <ul className="mt-2 space-y-2 border-t border-gray-200 pt-2">
                {previousNotes.map((note) => (
                  <li key={note.id} className="space-y-0.5">
                    <p className="text-xs text-gray-500">
                      {note.note_date} · {note.task_count} task{note.task_count === 1 ? "" : "s"}
                    </p>
                    <p className="break-words text-gray-700">{note.summary}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <div className="space-y-2">
        <button
          onClick={handleShowToday}
          className="rounded border border-blue-600 px-3 py-2 text-blue-700 hover:bg-blue-50"
        >
          What should I do today?
        </button>
        {picks && (
          picks.length ? (
            <ol className="list-decimal space-y-2 rounded-lg bg-blue-50 p-4 pl-8">
              {picks.map((p) => (
                <li key={p.id}>
                  <p className="font-medium">{p.title}</p>
                  <p className="text-sm text-gray-700">{p.reasons.join(" · ")}</p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-gray-600">Nothing open. Enjoy the quiet.</p>
          )
        )}
      </div>

      {tasks.length > 0 && <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks..."
          aria-label="Search tasks"
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <select
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          aria-label="Filter by owner"
          className="rounded border border-gray-300 px-3 py-2"
        >
          <option value="all">All owners</option>
          <option value="unassigned">Unassigned</option>
          {ownerNames.map((name) => <option key={name.toLowerCase()} value={name}>{name}</option>)}
        </select>
      </div>}

      <Section title="Needs your attention" items={attention} patch={patch} load={load} onError={setError} />
      <Section title="Ready" items={ready} patch={patch} load={load} onError={setError} />
      <Section title="Done" items={done} patch={patch} load={load} onError={setError} />
      {tasks.length > 0 && !visible.length && (
        <div className="space-y-2 text-gray-600">
          <p>No tasks match your filter.</p>
          <button
            onClick={() => { setOwner("all"); setQuery(""); }}
            className="rounded border border-blue-500 px-3 py-1 text-sm text-blue-700 hover:bg-blue-50"
          >
            Clear filters
          </button>
        </div>
      )}
      {!tasks.length && <p className="text-gray-500">No tasks yet. Paste some notes above.</p>}
    </main>
  );
}