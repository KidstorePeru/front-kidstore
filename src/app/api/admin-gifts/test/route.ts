import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Recorre los casos de prueba del panel de regalos (solo con una clave de prueba: no se envía nada de verdad).
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/gifts/test", { method: "POST", body: {}, admin: true });
}
