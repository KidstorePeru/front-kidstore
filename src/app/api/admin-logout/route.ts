import { NextResponse } from "next/server";
import { ADMIN_COOKIE, closeAdminSession, setAdminCookie } from "@/lib/adminSession";
import { fromThisSite } from "@/lib/loginGuard";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!fromThisSite(request.headers)) {
    return NextResponse.json({ success: false, error: "No autorizado." }, { status: 403 });
  }
  closeAdminSession(request.headers.get("cookie"));
  const res = NextResponse.json({ success: true });
  setAdminCookie(res, ADMIN_COOKIE, "", 0);
  return res;
}
