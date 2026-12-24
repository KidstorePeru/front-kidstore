import { assertAdmin } from "@/lib/adminSession";
import { badRequest, IMAGES_BODY, proxyToBackend, readJson } from "@/lib/backend";

// Cambia el estado de un pedido desde el panel (el cliente lo ve en su historial). Puede llevar
// capturas de la entrega o del reembolso (hasta 6): por eso el tiempo de espera es mayor.
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const body = await readJson(request, IMAGES_BODY);
  if (!body) return badRequest();
  return proxyToBackend("/admin/orders/status", { method: "PATCH", body, admin: true, timeoutMs: 60_000 });
}
