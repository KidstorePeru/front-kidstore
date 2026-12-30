import { assertAdmin } from "@/lib/adminSession";
import { badRequest, IMAGES_BODY, isId, proxyToBackend, readJson } from "@/lib/backend";

// «Ya lo entregué»: en un pedido con algo a mano y algo que sale solo, marca lo que el equipo ya entregó, con sus capturas
// (hasta 6). El pedido sigue en curso y pasa a Entregado cuando sale lo que falta. `undo`: se marcó por error.
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  const body = isId(id) ? await readJson(request, IMAGES_BODY) : null, items = body?.items;
  if (!body || !Array.isArray(items) || !items.length || !items.every(isId)) return badRequest();
  const send = body.undo === true ? { items: items.map(Number), undo: true } : {
    items: items.map(Number),
    ...(Array.isArray(body.images) && body.images.length ? { images: body.images } : {}),
    ...(typeof body.link === "string" && body.link ? { link: body.link } : {}),
    // Monedas de TikTok: lo que el equipo marcó (su cuenta, sin tu tarjeta, sesión cerrada), y nada más.
    ...(body.tiktok && typeof body.tiktok === "object" ? { tiktok: checks(body.tiktok as Record<string, unknown>) } : {}),
  };
  return proxyToBackend(`/admin/orders/${id}/done`, { method: "POST", admin: true, body: send, timeoutMs: 60_000 });
}
const checks = (t: Record<string, unknown>) => ({ account: t.account === true, card: t.card === true, session: t.session === true });
