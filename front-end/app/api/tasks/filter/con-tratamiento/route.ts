import { forwardJson } from "@/lib/backend-proxy";
export async function GET(request: Request) { return forwardJson(request, "/tasks/filter/con-tratamiento", { wrapData: true }); }
