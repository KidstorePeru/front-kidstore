import { NextResponse } from "next/server";
import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyToBackend, readJson } from "@/lib/backend";
import { qrLook, tiktokQrUrl, tiktokUser, tiktokVia } from "@/lib/tiktok";
import { totpState } from "@/lib/totp";

// Monedas de TikTok desde el panel: mandar el QR de inicio de sesión al cliente (`qr`), decir que ya entramos a su cuenta
// (`open`), pedirle el código que le mandó TikTok (`code`; GET lo devuelve cuando lo escribe), pedirle que lo repita (`again`) o corregir el usuario que escribió mal (`user`). Del QR solo viaja su enlace y cómo está dibujado: ni la imagen, ni el enlace en un error o registro.
export const dynamic = "force-dynamic";

const no = (status: number, code: string, error: string) => NextResponse.json({ success: false, code, error }, { status });

/** Quien entrara al panel con la contraseña robada podría pedirle su aprobación o su código a un cliente: por eso, en la web de
 *  verdad, hace falta el segundo paso. */
const needsTotp = (what: string) => (process.env.NODE_ENV === "production" && totpState() !== "on"
  ? no(409, "TOTP_NEEDED", `Para ${what}, primero enciende el código de 6 cifras en Seguridad`) : null);

/** El código que escribió el cliente, solo mientras vale. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  return isId(id) ? needsTotp("ver el código de TikTok") ?? proxyToBackend(`/admin/orders/${id}/tiktok/code`, { admin: true, secret: true, headers: { "Cache-Control": "no-store" } }) : badRequest();
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  const body = isId(id) ? await readJson(request, 4096) : null;
  if (body?.action === "user") {
    const user = tiktokUser(body.user);
    return user ? proxyToBackend(`/admin/orders/${id}/tiktok`, { method: "POST", admin: true, body: { action: "user", user } }) : no(400, "BAD_USER", "Ese no es un usuario de TikTok.");
  }
  // `id` del cuerpo: el paso que se estaba viendo (0 = todavía ninguno). Si ya cambió, el servidor no hace nada.
  if (!body || !["qr", "code", "open", "again"].includes(body.action as string) || !(body.id === 0 || isId(body.id))) return badRequest();
  const { action } = body, step = Number(body.id);
  if (action === "code") {
    const via = tiktokVia(body.via);
    return via ? needsTotp("pedir el código de TikTok") ?? proxyToBackend(`/admin/orders/${id}/tiktok`, { method: "POST", admin: true, body: { action, via, id: step } }) : badRequest();
  }
  if (action !== "qr") {
    // Al pedir otro QR: se abrió una cuenta que no es la del pedido (`other`) y ya se cerró la sesión (`closed`).
    const said = action === "again" ? { ...(body.other === true ? { other: true } : {}), ...(body.closed === true ? { closed: true } : {}) } : {};
    return proxyToBackend(`/admin/orders/${id}/tiktok`, { method: "POST", admin: true, body: { action, id: step, ...said } });
  }

  const locked = needsTotp("mandar un QR de TikTok");
  if (locked) return locked;
  const url = tiktokQrUrl(body.url);
  if (!url) return no(400, "BAD_QR", "Ese no es un QR de inicio de sesión de TikTok.");
  return proxyToBackend(`/admin/orders/${id}/tiktok`, { method: "POST", admin: true, body: { action, url, ...qrLook(body.look), id: step } });
}
