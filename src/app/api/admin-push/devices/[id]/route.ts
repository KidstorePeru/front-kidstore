import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend } from "@/lib/backend";

// Quitar un equipo: deja de recibir los avisos del panel al momento.
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  return proxyToBackend(`/admin/push/devices/${id}`, { method: "DELETE", admin: true });
}
