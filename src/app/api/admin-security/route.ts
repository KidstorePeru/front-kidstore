import { NextResponse } from "next/server";
import { adminCredentials, assertAdmin, MAX_SESSION_MS, readDevice, readSession, renewAdminSession } from "@/lib/adminSession";
import { loginGuard, WINDOW_MS } from "@/lib/loginGuard";
import { totpState } from "@/lib/totp";

// Estado de la seguridad del panel (pestaña Seguridad). Solo dice si cada cosa está puesta: nunca devuelve una clave.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const cookies = request.headers.get("cookie");
  const session = readSession(cookies)!;
  const res = NextResponse.json({
    success: true,
    admin: { email: session.email, name: "Administrador", role: "owner" },
    totp: totpState(),
    trusted: !!readDevice(cookies)?.trusted,
    oldVars: adminCredentials().oldVars,
    session: { since: session.iat, idleUntil: session.exp, until: session.iat + MAX_SESSION_MS },
    fails: loginGuard().recent(),
    failsMinutes: WINDOW_MS / 60_000,
  }, { headers: { "Cache-Control": "no-store" } });
  return renewAdminSession(cookies, res);
}
