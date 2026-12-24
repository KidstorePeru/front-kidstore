import { assertAdmin, renewAdminSession } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Novedades al instante para el panel: espera hasta 25 s a que cambie cualquier pedido (nuevo pedido,
// estado, mensaje…) y responde en cuanto pasa. El panel entonces recarga la lista. Como el panel abierto la llama todo
// el rato, aquí se alarga la sesión: ya no se cierra a media jornada.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const url = new URL(request.url);
  const q = new URLSearchParams();
  const since = url.searchParams.get("since");
  if (since && /^\d{1,16}$/.test(since)) {
    q.set("since", since);
    if (url.searchParams.get("wait") === "1") q.set("wait", "1");
  }
  const res = await proxyToBackend(`/admin/orders/events?${q}`, {
    admin: true,
    timeoutMs: 40_000,
    headers: { "Cache-Control": "no-store" },
  });
  return renewAdminSession(request.headers.get("cookie"), res);
}
