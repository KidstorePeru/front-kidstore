import type { VisibilityOverrides } from "@/config/visibility";

// Lecturas del backend para lo que arma el servidor: sitemap, títulos y datos para Google. Se guardan una hora.
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? "";

/** JSON del backend; null si no hay backend o falla. */
export async function backendJson<T>(path: string, headers: Record<string, string> = {}): Promise<T | null> {
  if (!API_URL) return null;
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers, signal: AbortSignal.timeout(8_000), next: { revalidate: 3600 },
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

let last: VisibilityOverrides | null = null;

/** Lo que el admin ocultó en el panel (la misma fuente que VisibilityContext vía /api/site-config). Si el backend no
 *  responde, lo último que dijo: así una caída no le muestra a Google lo que está oculto. Recién arrancada y sin nada
 *  todavía, falla a propósito: Next sigue sirviendo la última página buena y vuelve a intentarlo. Por eso no se usa en
 *  páginas que se arman en cada visita (la tienda de Fortnite) ni en app/layout.tsx. Al construir no hay página anterior:
 *  vale lo del código. */
export async function siteConfig(): Promise<VisibilityOverrides> {
  const json = await backendJson<{ success?: boolean; config?: VisibilityOverrides }>("/site-config", { "x-api-key": API_KEY });
  if (json?.success && json.config && typeof json.config === "object") last = json.config;
  if (!last && API_URL && process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build")
    throw new Error("El panel no respondió qué está oculto");
  return last ?? {};
}
