import { backendFetch } from "@/lib/backend-proxy";
export async function POST(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params; const formData = await request.formData();
  const response = await backendFetch(request, `/tasks/${encodeURIComponent(taskId)}/documents`, { method: "POST", body: formData });
  const data = await response.json().catch(() => null); return Response.json({ data }, { status: response.status });
}
