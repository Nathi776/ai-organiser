import { isValidIsoDate } from "@/lib/dates";
import { deleteTask, updateTask } from "@/lib/store";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return Response.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }
  const body = raw as Record<string, unknown>;
  const patch: {
    status?: "open" | "done";
    due_date?: string | null;
    assigned_to?: string | null;
    project?: string | null;
    title?: string;
    priority?: "high" | "normal" | "low";
  } = {};

  if (body.status !== undefined) {
    if (body.status !== "open" && body.status !== "done")
      return Response.json({ error: "status must be open or done" }, { status: 400 });
    patch.status = body.status;
  }
  if (body.due_date !== undefined) {
    if (
      body.due_date !== null &&
      (typeof body.due_date !== "string" || !isValidIsoDate(body.due_date))
    )
      return Response.json({ error: "due_date must be a valid YYYY-MM-DD date or null" }, { status: 400 });
    patch.due_date = body.due_date;
  }
  if (body.assigned_to !== undefined) {
    if (body.assigned_to !== null && typeof body.assigned_to !== "string")
      return Response.json({ error: "assigned_to must be text or null" }, { status: 400 });
    const name = body.assigned_to === null ? null : body.assigned_to.trim().slice(0, 80);
    patch.assigned_to = name ? name : null;
  }
  if (body.project !== undefined) {
    if (body.project !== null && typeof body.project !== "string")
      return Response.json({ error: "project must be text or null" }, { status: 400 });
    const project = body.project === null ? null : body.project.trim().slice(0, 80);
    patch.project = project ? project : null;
  }
  if (body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim())
      return Response.json({ error: "title must be a non-empty string" }, { status: 400 });
    patch.title = body.title.trim().slice(0, 200);
  }
  if (body.priority !== undefined) {
    if (body.priority !== "high" && body.priority !== "normal" && body.priority !== "low")
      return Response.json({ error: "priority must be high, normal, or low" }, { status: 400 });
    patch.priority = body.priority;
  }

  return updateTask(Number(id), patch)
    ? Response.json({ ok: true })
    : Response.json({ error: "not found" }, { status: 404 });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const deleted = deleteTask(Number(id));
  return deleted
    ? Response.json({ ok: true })
    : Response.json({ error: "not found" }, { status: 404 });
}