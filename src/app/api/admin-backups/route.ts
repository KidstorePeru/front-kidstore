import { assertAdmin } from "@/lib/adminSession";
import { proxyToBackend } from "@/lib/backend";

// Respaldos de la base de datos (pestaña Seguridad): cómo están, y hacer uno ahora (contesta en cuanto empieza).
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/backups", { admin: true });
}

export async function POST(request: Request) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  return proxyToBackend("/admin/backups", { method: "POST", admin: true });
}
