import { updateTask } from "@/lib/store";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const patch: {
    status?: "open" | "done";
    due_date?: string | null;
    assigned_to?: string | null;
  } = {};

  if (body.status !== undefined) {
    if (body.status !== "open" && body.status !== "done")
      return Response.json({ error: "status must be open or done" }, { status: 400 });
    patch.status = body.status;
  }
  if (body.due_date !== undefined) {
    if (body.due_date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(body.due_date))
      return Response.json({ error: "due_date must be YYYY-MM-DD or null" }, { status: 400 });
    patch.due_date = body.due_date;
  }
  if (body.assigned_to !== undefined) {
    if (body.assigned_to !== null && typeof body.assigned_to !== "string")
      return Response.json({ error: "assigned_to must be text or null" }, { status: 400 });
    const name = body.assigned_to?.trim().slice(0, 80);
    patch.assigned_to = name ? name : null;
  }

  return updateTask(Number(id), patch)
    ? Response.json({ ok: true })
    : Response.json({ error: "not found" }, { status: 404 });
}