import { backendFetch } from "@/lib/backend-proxy";
export async function GET(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  const response = await backendFetch(request, `/tasks/${encodeURIComponent(taskId)}`);
  const body = await response.json().catch(() => null);
  return Response.json({ data: body }, { status: response.status });
}
export async function PATCH(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params; const body = await request.json();
  const sanitized: Record<string, unknown> = {};
  for (const key of ["nombre", "descripcion", "tipo", "amenazaId", "activoId", "riesgoId", "fechaLimite", "tratamiento", "controles"]) if (body[key] !== undefined) sanitized[key] = body[key];
  const response = await backendFetch(request, `/tasks/${encodeURIComponent(taskId)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sanitized) });
  const result = await response.json().catch(() => null);
  return Response.json({ data: result }, { status: response.status });
}
