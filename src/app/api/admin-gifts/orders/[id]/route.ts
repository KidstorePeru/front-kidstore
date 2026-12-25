import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend } from "@/lib/backend";

// ¿Se puede entregar, cancelar o reembolsar ese pedido sin que su regalo salga igual? Solo mira: no cambia nada.
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params, to = new URL(request.url).searchParams.get("to") ?? "";
  if (!isId(id) || !/^(delivered|cancelled|refunded|rejected)$/.test(to)) return badRequest();
  return proxyToBackend(`/admin/gifts/orders/${id}?to=${to}`, { admin: true, timeoutMs: 45_000, headers: { "Cache-Control": "no-store" } });
}
