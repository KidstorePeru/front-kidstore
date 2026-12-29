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
  const { notify, tiktok, ...change } = body;
  const quiet = notify === false && body.status === "cancelled" ? { notify: false } : {};
  // Monedas de TikTok, al entregarlas o al cortar el pedido: lo que el equipo marcó (su cuenta, sin tu tarjeta, sesión cerrada),
  // y nada más.
  const t = tiktok && typeof tiktok === "object" ? (tiktok as Record<string, unknown>) : null;
  const checks = t ? { tiktok: { account: t.account === true, card: t.card === true, session: t.session === true } } : {};
  return proxyToBackend("/admin/orders/status", { method: "PATCH", body: { ...change, ...quiet, ...checks }, admin: true, timeoutMs: 60_000 });
}
