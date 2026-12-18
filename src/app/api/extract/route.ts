import { extract } from "@/lib/extract";

export async function POST(req: Request) {
  const { notes } = await req.json();
  if (typeof notes !== "string" || !notes.trim()) {
    return Response.json({ error: "notes required" }, { status: 400 });
  }
  try {
    return Response.json(await extract(notes));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Extraction failed" }, { status: 500 });
  }
}