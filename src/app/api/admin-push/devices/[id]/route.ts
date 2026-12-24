import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend } from "@/lib/backend";

// Quitar un equipo (o «all»: todos): deja de recibir los avisos del panel al momento.
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (id !== "all" && !isId(id)) return badRequest();
  return proxyToBackend(`/admin/push/devices/${id}`, { method: "DELETE", admin: true });
}
