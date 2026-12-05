import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Reseñas de los clientes para moderar (panel).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/reviews", { admin: true, fallback: { reviews: [] }, headers: { "Cache-Control": "no-store" } });
}
