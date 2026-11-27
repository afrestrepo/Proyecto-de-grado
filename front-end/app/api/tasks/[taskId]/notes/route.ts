import { backendFetch } from "@/lib/backend-proxy";
export async function POST(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params; const body = await request.json();
  const response = await backendFetch(request, `/tasks/${encodeURIComponent(taskId)}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texto: body.texto }) });
  const data = await response.json().catch(() => null); return Response.json({ data }, { status: response.status });
}
