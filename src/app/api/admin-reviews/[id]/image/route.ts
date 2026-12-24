import { assertAdmin } from "@/lib/adminSession";
import { badRequest, isId, proxyImage } from "@/lib/backend";

// Captura de una reseña (panel; se ve aunque aún no esté publicada).
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const unauth = assertAdmin(request);
  if (unauth) return unauth;
  const { id } = await params;
  if (!isId(id)) return badRequest();
  return proxyImage(`/admin/reviews/${id}/image`);
}
