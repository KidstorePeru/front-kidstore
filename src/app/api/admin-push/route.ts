import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Avisos push del panel: ¿están configurados? ¿cuántos dispositivos los tienen activos?
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/push", { admin: true, fallback: { ready: false, devices: 0 }, headers: { "Cache-Control": "no-store" } });
}
