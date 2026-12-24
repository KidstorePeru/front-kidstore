import { assertAdmin } from "@/lib/adminSession";
import { badRequest, forwardQuery, proxyToBackend } from "@/lib/backend";

// Pedidos para el panel de administración (siempre datos frescos). Sin parámetros, todos. days: los de esos días más los
// que siguen abiertos · ids: solo esos · q: buscar en todo el historial · before + limit: una página más antigua.
export const dynamic = "force-dynamic";

const QUERY = {
  days: /^[1-9]\d{0,3}$/, ids: /^\d{1,10}(,\d{1,10}){0,199}$/, q: /^[^\p{Cc}]{1,200}$/u, before: /^[1-9]\d{0,9}$/, limit: /^[1-9]\d{0,3}$/,
};

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const query = forwardQuery(request, QUERY);
  if (query === null) return badRequest();
  return proxyToBackend(`/admin/orders${query}`, {
    admin: true,
    fallback: { orders: [] },
    headers: { "Cache-Control": "no-store" },
  });
}
