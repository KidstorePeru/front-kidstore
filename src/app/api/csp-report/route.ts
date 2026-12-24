import { clientIp, ipKey } from "@/lib/loginGuard";

// Aviso del navegador: la política de seguridad (CSP, next.config.ts) bloqueó algo. Solo se anota en los registros de
// Railway; sirve para enterarse si falta permitir un sitio… o si alguien logró meter código. La puede llamar cualquiera:
// por eso el tope de tamaño, el límite por conexión y el total por hora.
export const dynamic = "force-dynamic";

const MAX_BODY = 16 * 1024;
const PER_IP = 10, PER_HOUR = 200, HOUR = 3_600_000;
const seen = new Map<string, number>();
const lines = new Set<string>();
let resetAt = 0, total = 0;

/** Sin la parte de «?…» (la página del pedido lleva ahí su código) y en una sola línea. */
const clean = (v: unknown, max = 120) => String(v ?? "").split(/[?#]/)[0].replace(/[^\x20-\x7e]/g, "").slice(0, max);

export async function POST(request: Request) {
  const done = () => new Response(null, { status: 204 });
  const now = Date.now();
  if (now > resetAt) { resetAt = now + HOUR; total = 0; seen.clear(); lines.clear(); }
  const ip = ipKey(clientIp(request.headers)), n = (seen.get(ip) ?? 0) + 1;
  if (n > PER_IP || total >= PER_HOUR) return done();
  seen.set(ip, n);
  total += 1;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY || !request.body) return done();
  try {
    const reader = request.body.getReader();
    const parts: Uint8Array[] = [];
    for (let size = 0; ;) {
      const { done: end, value } = await reader.read();
      if (end) break;
      size += value.byteLength;
      if (size > MAX_BODY) { reader.cancel().catch(() => {}); return done(); }
      parts.push(value);
    }
    const data: unknown = JSON.parse(Buffer.concat(parts).toString("utf8"));
    // Dos formatos: el de siempre ({"csp-report": …}) y el nuevo (lista de { type, body }).
    for (const item of (Array.isArray(data) ? data : [data]).slice(0, 5) as Record<string, unknown>[]) {
      const r = (item?.["csp-report"] ?? item?.body) as Record<string, unknown> | undefined;
      if (!r || typeof r !== "object") continue;
      const blocked = clean(r["blocked-uri"] ?? r.blockedURL), rule = clean(r["effective-directive"] ?? r.effectiveDirective ?? r["violated-directive"], 40);
      if (/^(chrome|moz|safari-web|ms-browser)-extension|^about/.test(blocked)) continue; // extensiones del propio visitante
      const line = `${rule} bloqueó «${blocked || "?"}» en ${clean(r["document-uri"] ?? r.documentURL)}`;
      if (lines.has(line)) continue;
      lines.add(line);
      console.warn(`[csp] ${line}`);
    }
  } catch { /* no era un aviso válido */ }
  return done();
}
