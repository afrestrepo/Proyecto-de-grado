const BACKEND_URL = (process.env.BACKEND_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000").replace(/\/$/, "");

/** Forward a browser request to NestJS while preserving the HttpOnly session cookie and Origin. */
export async function backendFetch(request: Request, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const cookie = request.headers.get("cookie");
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (cookie) headers.set("cookie", cookie);
  if (origin) headers.set("origin", origin);
  if (fetchSite) headers.set("sec-fetch-site", fetchSite);
  return fetch(`${BACKEND_URL}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}

export async function forwardJson(request: Request, path: string, options: { method?: string; body?: unknown; wrapData?: boolean } = {}) {
  const method = options.method ?? request.method;
  const response = await backendFetch(request, path, {
    method,
    headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 204) return new Response(null, { status: 204 });
  const body = await response.json().catch(() => null);
  return Response.json(options.wrapData ? { data: body } : body, { status: response.status });
}
