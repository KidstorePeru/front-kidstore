import { assertAdmin } from "@/lib/adminSession";
import { badRequest, proxyImage } from "@/lib/backend";

// Captura de una reseña (panel; se ve aunque aún no esté publicada).
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return badRequest();
  return proxyImage(`/admin/reviews/${id}/image`);
}
