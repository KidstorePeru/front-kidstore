import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyImage } from "@/lib/backend";

// Imagen enviada en el chat de un pedido (solo el panel, con sesión de administrador).
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; mid: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id, mid } = await params;
  if (!isId(id) || !/^\d{1,15}$/.test(mid)) return badRequest();
  return proxyImage(`/admin/orders/${id}/messages/${mid}/image`);
}
