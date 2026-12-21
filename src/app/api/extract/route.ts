import { extract } from "@/lib/extract";
import { saveNote } from "@/lib/store";

function today() {
  // Local date as YYYY-MM-DD (toISOString would give UTC)
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function POST(req: Request) {
  const { notes, note_date, speaker } = await req.json();
  if (typeof notes !== "string" || !notes.trim()) {
    return Response.json({ error: "notes required" }, { status: 400 });
  }
  if (notes.length > 20000) {
    return Response.json({ error: "Notes too long (max 20,000 characters)" }, { status: 400 });
  }
  const noteDate =
    typeof note_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(note_date)
      ? note_date
      : today();

  // Strip line breaks so nobody can type a whole instruction into the name box
  const speakerName =
    typeof speaker === "string"
      ? speaker.replace(/[\r\n]+/g, " ").trim().slice(0, 40) || undefined
      : undefined;

  try {
    const result = await extract(notes, speakerName);
    // Don't save empty extractions: nothing to organise
    if (!result.tasks.length) {
      return Response.json({ note_id: null, note_date: noteDate, ...result });
    }
    const noteId = saveNote(notes, noteDate, result);
    return Response.json({ note_id: noteId, note_date: noteDate, ...result });
  } catch (e) {
    console.error(e);
    const status = (e as { status?: number }).status;
    if (status === 429 || status === 503) {
      return Response.json(
        { error: "The AI is busy right now (free-tier limit or high demand). Wait a minute and try again." },
        { status }
      );
    }
    return Response.json({ error: "Extraction failed. Please try again." }, { status: 500 });
  }
}