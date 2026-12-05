import { assertAdmin } from "@/lib/adminSession";

// Imagen enviada en el chat de un pedido (solo el panel, con sesión de administrador).
export const dynamic = "force-dynamic";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";
const ADMIN_TOKEN = process.env.ADMIN_SESSION_TOKEN ?? "";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; mid: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id, mid } = await params;
  if (!/^\d{1,12}$/.test(id) || !/^\d{1,15}$/.test(mid)) return Response.json({ success: false, error: "id no válido." }, { status: 400 });
  if (!BACKEND_URL || !ADMIN_TOKEN) return Response.json({ success: false, error: "Backend no configurado." }, { status: 500 });

  try {
    const res = await fetch(`${BACKEND_URL}/admin/orders/${id}/messages/${mid}/image`, {
      headers: { "x-api-key": API_KEY, "x-admin-key": ADMIN_TOKEN },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) {
      const json = await res.json().catch(() => ({}));
      return Response.json({ success: false, error: json.error ?? "No se pudo cargar la imagen." }, { status: res.ok ? 502 : res.status });
    }
    return new Response(await res.arrayBuffer(), {
      headers: { "Content-Type": type, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return Response.json({ success: false, error: "No se pudo conectar con el servidor." }, { status: 502 });
  }
}
