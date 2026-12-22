import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Entregas automáticas: una recarga que no salió sola ya la hizo el equipo a mano ({ row }).
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  const body = await readJson(request);
  if (!/^\d{1,10}$/.test(id) || !body) return badRequest();
  return proxyToBackend(`/admin/auto/orders/${id}/manual`, { method: "POST", body, admin: true });
}
