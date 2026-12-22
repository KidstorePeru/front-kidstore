import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Entregas automáticas: volver a intentar lo que no se compró o falló en un pedido (opcional: con el ID corregido).
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,10}$/.test(id)) return badRequest();
  return proxyToBackend(`/admin/auto/orders/${id}/retry`, { method: "POST", body: (await readJson(request)) ?? {}, admin: true });
}
