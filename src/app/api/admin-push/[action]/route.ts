import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Activar / desactivar / probar los avisos push en este dispositivo (panel).
export const dynamic = "force-dynamic";
const ACTIONS = new Set(["subscribe", "unsubscribe", "test"]);

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { action } = await params;
  if (!ACTIONS.has(action)) return badRequest();
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend(`/admin/push/${action}`, { method: "POST", body, admin: true });
}
