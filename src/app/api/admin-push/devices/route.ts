import { assertAdmin } from "@/lib/adminSession";
import { badRequest, forwardQuery, proxyToBackend } from "@/lib/backend";

// Equipos que reciben los avisos del panel (nombre y fecha; nunca su dirección de avisos). `me`: huella SHA-256 de la
// dirección de este navegador, para que el servidor señale cuál es (current).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const query = forwardQuery(request, { me: /^[0-9a-f]{64}$/ });
  if (query === null) return badRequest();
  return proxyToBackend(`/admin/push/devices${query}`, { admin: true, headers: { "Cache-Control": "no-store" } });
}
