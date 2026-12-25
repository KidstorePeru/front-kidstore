import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend, readJson } from "@/lib/backend";

// Entregas automáticas: volver a intentar lo que no se compró o falló en un pedido (opcional: con el ID corregido).
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!isId(id)) return badRequest();
  return proxyToBackend(`/admin/auto/orders/${id}/retry`, { method: "POST", body: (await readJson(request)) ?? {}, admin: true, timeoutMs: 45_000 });
}
