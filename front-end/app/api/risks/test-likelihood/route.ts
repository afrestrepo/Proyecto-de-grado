import { backendFetch } from "@/lib/backend-proxy";
export async function POST(request: Request) {
  const body = await request.json(); const response = await backendFetch(request, "/risk-assessments/test-likelihood", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => null); return Response.json(data, { status: response.status });
}
