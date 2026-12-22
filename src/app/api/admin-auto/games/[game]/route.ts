import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyToBackend, readJson } from "@/lib/backend";

// Entregas automáticas: encender/apagar un juego y elegir sus paquetes. La primera lectura del catálogo del
// proveedor puede tardar: por eso el tiempo de espera es mayor.
export const dynamic = "force-dynamic";

export async function PUT(request: Request, { params }: { params: Promise<{ game: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { game } = await params;
  const body = await readJson(request);
  if (!body || !/^[a-z]{2,20}$/.test(game)) return badRequest();
  return proxyToBackend(`/admin/auto/games/${game}`, { method: "PUT", body, admin: true, timeoutMs: 60_000 });
}
