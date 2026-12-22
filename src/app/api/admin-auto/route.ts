import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Entregas automáticas (panel): estado, saldo, precios, últimas compras y ajustes.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const fresh = new URL(request.url).searchParams.get("fresh") === "1";
  return proxyToBackend(`/admin/auto${fresh ? "?fresh=1" : ""}`, { admin: true, timeoutMs: 30_000, headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend("/admin/auto", { method: "PUT", body, admin: true });
}
