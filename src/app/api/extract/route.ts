import { extract } from "@/lib/extract";
import { saveNote } from "@/lib/store";

function today() {
  // Local date as YYYY-MM-DD (toISOString would give UTC)
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function POST(req: Request) {
  const { notes, note_date } = await req.json();
  if (typeof notes !== "string" || !notes.trim()) {
    return Response.json({ error: "notes required" }, { status: 400 });
  }
  const noteDate =
    typeof note_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(note_date)
      ? note_date
      : today();

  try {
    const result = await extract(notes);
    const noteId = saveNote(notes, noteDate, result);
    return Response.json({ note_id: noteId, note_date: noteDate, ...result });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Extraction failed" }, { status: 500 });
  }
}