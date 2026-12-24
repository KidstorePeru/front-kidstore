import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Últimos movimientos del panel (cambios de estado, accesos vistos, ajustes…), del más nuevo al más antiguo.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 30));
  const before = url.searchParams.get("before");
  const q = new URLSearchParams({ limit: String(Math.floor(limit)) });
  if (before && /^\d{1,15}$/.test(before)) q.set("before", before);
  return proxyToBackend(`/admin/audit?${q}`, { admin: true, headers: { "Cache-Control": "no-store" } });
}
