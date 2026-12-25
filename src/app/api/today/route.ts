import { isValidIsoDate } from "@/lib/dates";
import { listTasks } from "@/lib/store";
import { pickToday } from "@/lib/today";

export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date") ?? "";
  if (!isValidIsoDate(date)) {
    return Response.json({ error: "date=YYYY-MM-DD required" }, { status: 400 });
  }
  const rows = listTasks("open") as Parameters<typeof pickToday>[0];
  return Response.json(pickToday(rows, date));
}