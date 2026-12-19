import { setStatus } from "@/lib/store";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const { status } = await req.json();
  if (status !== "open" && status !== "done") {
    return Response.json({ error: "status must be open or done" }, { status: 400 });
  }
  const ok = setStatus(Number(id), status);
  return ok
    ? Response.json({ ok: true })
    : Response.json({ error: "not found" }, { status: 404 });
}