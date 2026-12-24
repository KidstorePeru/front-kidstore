import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend, readJson } from "@/lib/backend";

// Reabrir o cerrar el chat de un pedido entregado (panel).
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!isId(id)) return badRequest();
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend(`/admin/orders/${id}/chat`, { method: "PATCH", body, admin: true });
}
