import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// La respuesta de una hoja no le salió a alguien (panel): se le reenvía, o se anota que se le envió por otro medio.
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend(`/admin/complaints/${id}/resend`, { method: "POST", body, admin: true, timeoutMs: 30_000 });
}
