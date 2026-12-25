import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Regalos automáticos de la tienda de Fortnite (panel): cómo está la conexión con el panel de regalos, y su interruptor.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const fresh = new URL(request.url).searchParams.get("fresh") === "1";
  return proxyToBackend(`/admin/gifts${fresh ? "?fresh=1" : ""}`, { admin: true, timeoutMs: 20_000, headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const body = await readJson(request);
  if (typeof body?.on !== "boolean") return badRequest();
  return proxyToBackend("/admin/gifts", { method: "PUT", body: { on: body.on }, admin: true, timeoutMs: 20_000 });
}
