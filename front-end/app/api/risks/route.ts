import { backendFetch } from "@/lib/backend-proxy";
export async function GET(request: Request) {
  const url = new URL(request.url); const useAI = url.searchParams.get("useAI") ?? "true";
  const response = await backendFetch(request, `/risk-assessments/simulate?useAI=${encodeURIComponent(useAI)}`);
  const data = await response.json().catch(() => null); return Response.json(data, { status: response.status });
}
export async function POST() {
  return Response.json({ message: "Riesgos endpoint - no implementado" }, { status: 501 });
}
