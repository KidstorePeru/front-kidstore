import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Reabrir o cerrar el chat de un pedido entregado (panel).
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend(`/admin/orders/${id}/chat`, { method: "PATCH", body, admin: true });
}
