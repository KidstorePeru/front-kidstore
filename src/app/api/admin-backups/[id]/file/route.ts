import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyDownload } from "@/lib/backend";

// Descargar un respaldo (cifrado, tal cual). Es un enlace normal: si falla se vuelve a Seguridad con un aviso, porque en la app
// instalada una página suelta con el error no tiene botón para regresar.
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!isId(id)) return badRequest();
  return (await proxyDownload(`/admin/backups/${id}/file`)) ?? new Response(null, { status: 303, headers: { Location: "/admin?tab=seguridad&descarga=no" } });
}
