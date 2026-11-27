import { backendFetch } from "@/lib/backend-proxy";
export async function PATCH(request: Request, { params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params; const body = await request.json();
  const response = await backendFetch(request, `/tasks/documents/${encodeURIComponent(docId)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nombreArchivo: body.nombreArchivo }) });
  const data = await response.json().catch(() => null); return Response.json({ data }, { status: response.status });
}
export async function DELETE(request: Request, { params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params; const response = await backendFetch(request, `/tasks/documents/${encodeURIComponent(docId)}`, { method: "DELETE" });
  if (response.status === 204) return new Response(null, { status: 204 });
  const data = await response.json().catch(() => null); return Response.json(data, { status: response.status });
}
