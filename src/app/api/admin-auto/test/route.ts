import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Entregas automáticas: ¿el proveedor nos deja comprar? La prueba sale del servidor de la tienda y no compra nada.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/auto/test", { method: "POST", body: {}, admin: true, timeoutMs: 45_000 });
}
