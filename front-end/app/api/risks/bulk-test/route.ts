import { backendFetch } from "@/lib/backend-proxy";
export async function GET(request: Request) {
  const url = new URL(request.url); const params = new URLSearchParams({ count: url.searchParams.get("count") ?? "10", useAI: url.searchParams.get("useAI") ?? "true", threatsPerAsset: url.searchParams.get("threatsPerAsset") ?? "3" });
  const response = await backendFetch(request, `/risk-assessments/bulk-test?${params}`);
  const data = await response.json().catch(() => null); return Response.json(data, { status: response.status });
}
