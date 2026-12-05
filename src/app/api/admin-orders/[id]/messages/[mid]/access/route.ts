import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Acceso a la cuenta que el cliente envió con el botón seguro del chat. Solo el panel lo puede
// leer (el servidor lo descifra y registra la consulta); nunca se guarda en caché.
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; mid: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id, mid } = await params;
  if (!/^\d{1,12}$/.test(id) || !/^\d{1,15}$/.test(mid)) return Response.json({ success: false, error: "id no válido." }, { status: 400 });
  return proxyToBackend(`/admin/orders/${id}/messages/${mid}/access`, {
    admin: true,
    headers: { "Cache-Control": "no-store" },
  });
}
