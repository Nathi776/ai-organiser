import { listTasks } from "@/lib/store";
import { dueCandidates } from "@/lib/dates";

export async function GET(req: Request) {
  const status = new URL(req.url).searchParams.get("status") ?? undefined;
  const rows = listTasks(status);
  return Response.json(
    rows.map((r) => ({
      ...r,
      candidates: r.due_date
        ? []
        : dueCandidates(r.due_text as string | null, r.note_date as string),
    }))
  );
}