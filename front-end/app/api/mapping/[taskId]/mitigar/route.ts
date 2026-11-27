import { forwardJson } from "@/lib/backend-proxy";
export async function POST(request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params; return forwardJson(request, `/mapping/${encodeURIComponent(taskId)}/mitigar`, { method: "POST", body: {} });
}
