import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Enviar la respuesta de una hoja de reclamación (panel). Espera más: el servidor manda el correo antes de contestar.
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend(`/admin/complaints/${id}/reply`, { method: "POST", body, admin: true, timeoutMs: 30_000 });
}
