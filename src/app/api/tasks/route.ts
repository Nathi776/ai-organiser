import { listTasks } from "@/lib/store";

export async function GET(req: Request) {
  const status = new URL(req.url).searchParams.get("status") ?? undefined;
  return Response.json(listTasks(status));
}