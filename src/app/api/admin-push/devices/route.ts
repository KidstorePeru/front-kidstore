import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Equipos que reciben los avisos del panel (nombre y fecha; nunca su dirección de avisos).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/push/devices", { admin: true, headers: { "Cache-Control": "no-store" } });
}
