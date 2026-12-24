import { assertAdmin } from "@/lib/adminSession";
import { badRequest, IMAGES_BODY, isId, proxyToBackend, readJson } from "@/lib/backend";

// Cambia el estado de un pedido desde el panel (el cliente lo ve en su historial). Puede llevar
// capturas de la entrega o del reembolso (hasta 6): por eso el tiempo de espera es mayor.
export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const body = await readJson(request, IMAGES_BODY);
  if (!body || !isId(body.id)) return badRequest();
  // `from`, `again`, `confirm` y `accept` (lo que se veía y lo que ya se aceptó) van tal cual. No avisar al cliente
  // (notify:false) solo vale al cancelar: de un pago confirmado, una entrega o un reembolso siempre se entera.
  const { notify, ...change } = body;
  const quiet = notify === false && body.status === "cancelled" ? { notify: false } : {};
  return proxyToBackend("/admin/orders/status", { method: "PATCH", body: { ...change, ...quiet }, admin: true, timeoutMs: 60_000 });
}
