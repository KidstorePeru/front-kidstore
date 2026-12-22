import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend } from "@/lib/backend";

// Robux que no se pudieron enviar con solo el usuario: el pedido pasa a «Vía Cuenta» y el cliente recibe el botón seguro.
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) return badRequest();
  return proxyToBackend(`/admin/auto/orders/${id}/via-account`, { method: "POST", body: {}, admin: true });
}
