import { assertAdmin, renewAdminSession } from "@/lib/adminSession";
import { badRequest, IMAGES_BODY, isId, proxyToBackend, readJson } from "@/lib/backend";

// Chat del pedido desde el panel: leer (con espera de hasta 25 s si no hay novedades) y escribir.
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!isId(id)) return badRequest();

  const url = new URL(request.url);
  const q = new URLSearchParams();
  for (const k of ["after", "wait", "seen", "since", "fmt"]) {
    const v = url.searchParams.get(k);
    if (v) q.set(k, v.slice(0, 64));
  }
  const res = await proxyToBackend(`/admin/orders/${id}/messages?${q}`, {
    admin: true,
    timeoutMs: 40_000,
    headers: { "Cache-Control": "no-store" },
  });
  return renewAdminSession(request.headers.get("cookie"), res);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!isId(id)) return badRequest();

  const body = await readJson(request, IMAGES_BODY);
  if (!body) return badRequest();
  const { text, image, clubCode, activationLink, clientId, fmt, reuse } = body;
  // clientId: identifica el mensaje; si se corta la señal y se reintenta, el servidor no lo guarda dos veces.
  const once = typeof clientId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(clientId) ? { clientId } : {};
  return proxyToBackend(`/admin/orders/${id}/messages`, {
    method: "POST",
    admin: true,
    timeoutMs: 30_000,
    // clubCode: código del Club de Fortnite Global (el servidor arma el mensaje con el enlace y pasa el pedido a Entregado).
    // reuse: ese código ya se había enviado antes y se manda igual.
    // activationLink: link de la prueba de Discord Nitro (el servidor arma el mensaje).
    body: typeof clubCode === "string"
      ? { clubCode: clubCode.slice(0, 600), reuse: reuse === true || undefined, ...once }
      : typeof activationLink === "string"
      ? { activationLink: activationLink.slice(0, 600), ...once }
      : { text: typeof text === "string" ? text : undefined, image, fmt: fmt === true || undefined, ...once },
  });
}
