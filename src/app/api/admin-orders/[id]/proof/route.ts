import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyImage } from "@/lib/backend";

// Imagen del comprobante de pago de un pedido (solo el panel, con sesión de administrador). Nunca queda pública.
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  return proxyImage(`/admin/orders/${id}/proof`, "No se pudo cargar el comprobante.");
}
