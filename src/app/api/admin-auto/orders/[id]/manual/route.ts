import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend, readJson } from "@/lib/backend";

// Entregas automáticas: una recarga que no salió sola ya la hizo el equipo a mano ({ row }).
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  const body = await readJson(request);
  if (!isId(id) || !body) return badRequest();
  return proxyToBackend(`/admin/auto/orders/${id}/manual`, { method: "POST", body, admin: true, timeoutMs: 45_000 });
}
