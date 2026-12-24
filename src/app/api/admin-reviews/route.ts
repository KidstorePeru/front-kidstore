import { assertAdmin } from "@/lib/adminSession";
import { badRequest, forwardQuery, proxyToBackend } from "@/lib/backend";

// Reseñas de los clientes para moderar (panel). Por partes con limit y offset; status: solo las de ese estado.
export const dynamic = "force-dynamic";

const QUERY = { limit: /^[1-9]\d{0,2}$/, offset: /^\d{1,6}$/, status: /^(approved|pending|private|hidden)$/ };

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const query = forwardQuery(request, QUERY);
  if (query === null) return badRequest();
  return proxyToBackend(`/admin/reviews${query}`, { admin: true, fallback: { reviews: [] }, headers: { "Cache-Control": "no-store" } });
}
