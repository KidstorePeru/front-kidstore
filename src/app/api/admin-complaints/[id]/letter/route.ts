import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend } from "@/lib/backend";

// La hoja pidió la respuesta por carta: el equipo confirma que ya la envió (panel).
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  return proxyToBackend(`/admin/complaints/${id}/letter`, { method: "POST", admin: true });
}
