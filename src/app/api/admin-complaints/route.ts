import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Libro de Reclamaciones (panel): lista de hojas (o ?summary=1, solo cuántas faltan responder) y datos del negocio.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const summary = new URL(request.url).searchParams.get("summary") === "1";
  return proxyToBackend(`/admin/complaints${summary ? "?summary=1" : ""}`, { admin: true, headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const body = await readJson(request);
  if (!body) return badRequest();
  return proxyToBackend("/admin/complaints/supplier", { method: "PUT", body, admin: true });
}
