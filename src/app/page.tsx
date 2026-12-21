"use client";
import { useCallback, useEffect, useState } from "react";

type Candidate = { date: string; label: string; hint?: string };
type Task = {
  id: number; title: string; assigned_to: string | null; mentioned_by: string | null;
  due_text: string | null; due_date: string | null; source_quote: string;
  quote_verified: number; status: "open" | "done"; note_date: string; candidates: Candidate[];
};
type TodayPick = {
  id: number; title: string; assigned_to: string | null; due_date: string | null;
  priority: string; reasons: string[];
};

function OwnerForm({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <form
      className="ml-7 flex items-center gap-2"
      onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()); }}
    >
      <input
        value={name} onChange={(e) => setName(e.target.value)}
        placeholder="Who owns this?"
        className="rounded border border-gray-300 px-2 py-1 text-sm"
      />
      <button className="rounded border border-blue-500 px-2 py-1 text-sm text-blue-700 hover:bg-blue-50">
        Assign
      </button>
    </form>
  );
}

const JSON_HEADERS = { "Content-Type": "application/json" };

function todayStr() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notes, setNotes] = useState("");
  const [noteDate, setNoteDate] = useState(""); // set after mount to avoid server/browser mismatch
  const [speaker, setSpeaker] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [picks, setPicks] = useState<TodayPick[] | null>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/tasks");
    setTasks(await r.json());
  }, []);

  useEffect(() => {
    setNoteDate(todayStr());
    try { setSpeaker(localStorage.getItem("speaker") ?? ""); } catch (e) { console.error("Could not read the saved speaker name.", e); }
    load();
  }, [load]);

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
    await fetch(`/api/tasks/${id}`, { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(body) });
    await load();
  }

  async function showToday() {
    const r = await fetch(`/api/today?date=${todayStr()}`);
    setPicks(await r.json());
  }

  const open = tasks.filter((t) => t.status === "open");
  const attention = open.filter((t) => !t.due_date || !t.assigned_to);
  const ready = open.filter((t) => t.due_date && t.assigned_to);
  const done = tasks.filter((t) => t.status === "done");

  function Card({ t }: { t: Task }) {
    return (
      <li className="rounded-lg border border-gray-300 p-3 space-y-2">
        <div className="flex items-start gap-3">
          <input
            type="checkbox" className="mt-1.5 h-4 w-4"
            checked={t.status === "done"}
            onChange={(e) => patch(t.id, { status: e.target.checked ? "done" : "open" })}
          />
          <div className="flex-1">
            <p className={t.status === "done" ? "line-through text-gray-500" : "font-medium"}>{t.title}</p>
            <p className="text-sm text-gray-600">
              {t.assigned_to ? `Owner: ${t.assigned_to}` : "⚠ No owner"}
              {t.mentioned_by ? ` · raised by ${t.mentioned_by}` : ""}
              {t.due_date ? ` · due ${t.due_date}` : ""}
            </p>
            <p className="text-sm italic text-gray-500">&ldquo;{t.source_quote}&rdquo;</p>
            {!t.quote_verified && (
              <p className="text-sm text-red-600">⚠ Quote not found in the notes. Check this task.</p>
            )}
          </div>
        </div>

        {t.status === "open" && !t.due_date && (
          <div className="ml-7 space-y-1">
            <p className="text-sm">
              {t.due_text ? <>They said <b>&ldquo;{t.due_text}&rdquo;</b>. Which date?</> : "No deadline mentioned."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {t.candidates.map((c) => (
                <button
                  key={c.date} title={c.hint}
                  onClick={() => patch(t.id, { due_date: c.date })}
                  className="rounded border border-blue-500 px-2 py-1 text-sm text-blue-700 hover:bg-blue-50"
                >
                  {c.label}{c.hint ? " ⚠" : ""}
                </button>
              ))}
              <input
                type="date" aria-label="Pick a date"
                className="rounded border border-gray-300 px-2 py-1 text-sm"
                onChange={(e) => e.target.value && patch(t.id, { due_date: e.target.value })}
              />
            </div>
            {t.candidates.some((c) => c.hint) && (
              <p className="text-xs text-amber-700">
                {t.candidates.filter((c) => c.hint).map((c) => `${c.label}: ${c.hint}`).join(" | ")}
              </p>
            )}
          </div>
        )}
        {t.status === "open" && !t.assigned_to && (
          <OwnerForm onSave={(name) => patch(t.id, { assigned_to: name })} />
        )}
      </li>
    );
  }

  const Section = ({ title, items }: { title: string; items: Task[] }) =>
    items.length ? (
      <section className="space-y-2">
        <h2 className="font-semibold">{title} ({items.length})</h2>
        <ul className="space-y-2">{items.map((t) => <Card key={t.id} t={t} />)}</ul>
      </section>
    ) : null;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">AI Organiser</h1>

      <div className="space-y-2">
        <textarea
          className="h-36 w-full rounded-lg border border-gray-300 p-3"
          placeholder="Paste meeting notes, a voice-note transcript, anything messy…"
          value={notes} onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex items-center gap-3">
          <label className="text-sm">
            Your name{" "}
            <input
              value={speaker}
              onChange={(e) => {
                setSpeaker(e.target.value);
                try { localStorage.setItem("speaker", e.target.value); } catch (e) { console.error("Could not save the speaker name.", e); }
              }}
              placeholder="optional"
              className="w-28 rounded border border-gray-300 px-2 py-1"
            />
          </label>
          <label className="text-sm">
            Notes written on{" "}
            <input
              type="date" value={noteDate} onChange={(e) => setNoteDate(e.target.value)}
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

      <div className="space-y-2">
        <button
          onClick={showToday}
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

      <Section title="Needs your attention" items={attention} />
      <Section title="Ready" items={ready} />
      <Section title="Done" items={done} />
      {!tasks.length && <p className="text-gray-500">No tasks yet. Paste some notes above.</p>}
    </main>
  );
}