import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend, readJson } from "@/lib/backend";

// Que ese regalo ya no salga solo ({ row }), o ninguno de los que faltan de ese pedido (sin row).
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params, body = (await readJson(request)) ?? {};
  if (!isId(id) || (body.row !== undefined && !isId(body.row))) return badRequest();
  return proxyToBackend(`/admin/gifts/orders/${id}/stop`, { method: "POST", body: body.row !== undefined ? { row: Number(body.row) } : {}, admin: true, timeoutMs: 45_000 });
}
