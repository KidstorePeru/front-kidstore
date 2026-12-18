import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Chat del pedido desde el panel: leer (con espera de hasta 25 s si no hay novedades) y escribir.
export const dynamic = "force-dynamic";

const ID_RE = /^\d{1,12}$/;

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!ID_RE.test(id)) return Response.json({ success: false, error: "id no válido." }, { status: 400 });

  const url = new URL(request.url);
  const q = new URLSearchParams();
  for (const k of ["after", "wait", "seen", "since"]) {
    const v = url.searchParams.get(k);
    if (v) q.set(k, v.slice(0, 64));
  }
  return proxyToBackend(`/admin/orders/${id}/messages?${q}`, {
    admin: true,
    timeoutMs: 40_000,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!ID_RE.test(id)) return Response.json({ success: false, error: "id no válido." }, { status: 400 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ success: false, error: "Solicitud no válida." }, { status: 400 });
  const { text, image, clubCode, activationLink } = body as { text?: unknown; image?: unknown; clubCode?: unknown; activationLink?: unknown };
  return proxyToBackend(`/admin/orders/${id}/messages`, {
    method: "POST",
    admin: true,
    timeoutMs: 30_000,
    // clubCode: código del Club de Fortnite Global (el servidor arma el mensaje con el enlace).
    // activationLink: link de la prueba de Discord Nitro (el servidor arma el mensaje).
    body: typeof clubCode === "string"
      ? { clubCode: clubCode.slice(0, 600) }
      : typeof activationLink === "string"
      ? { activationLink: activationLink.slice(0, 600) }
      : { text: typeof text === "string" ? text : undefined, image },
  });
}
