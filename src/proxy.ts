import { NextResponse, type NextRequest } from "next/server";
import { readAdminSession, renewAdminSession } from "@/lib/adminSession";
import { safeNext } from "@/lib/loginGuard";

// Solo el panel (Next 16 llama «proxy» a lo que antes era middleware). Sin sesión no se entrega ni la página: se va al
// acceso y luego se vuelve a donde se quería ir (p. ej. el chat de un aviso). El resto de la web no pasa por aquí.
export const config = { matcher: ["/admin", "/admin/:path*"] };

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const cookies = request.headers.get("cookie");
  const isLogin = pathname === "/admin/login" || pathname.startsWith("/admin/login/");

  let res: NextResponse;
  if (!isLogin && !readAdminSession(cookies)) {
    const params = new URLSearchParams(searchParams);
    params.delete("_rsc"); // interno de Next
    const next = safeNext(pathname + (params.size ? `?${params}` : ""));
    const to = request.nextUrl.clone();
    to.pathname = "/admin/login";
    to.search = next === "/admin" ? "" : `?next=${encodeURIComponent(next)}`;
    res = NextResponse.redirect(to, 307);
  } else {
    res = renewAdminSession(cookies, NextResponse.next());
  }
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
