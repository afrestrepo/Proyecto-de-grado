import { backendFetch } from "@/lib/backend-proxy";
export async function GET(request: Request) {
  const url = new URL(request.url); const limit = url.searchParams.get("limit") ?? "20";
  const response = await backendFetch(request, `/risk-assessments?limit=${encodeURIComponent(limit)}&skip=0`);
  const data = await response.json().catch(() => null); return Response.json(data, { status: response.status });
}
