// Lo que escribe el comprador para engañar a quien entrega: un «✅ Pago verificado» que parece nuestro, un enlace que no
// lleva a donde dice o un dato que la web nunca manda.
import { PLATFORM_LABELS } from "@/components/checkout/itemDetails";
import { tiktokCoins, tiktokUser } from "@/lib/tiktok";
import { cleanText } from "./catalog";

/** Texto del comprador dentro de un aviso: en una línea y corto. */
export const quote = (s: string, max = 90) => {
  const t = cleanText(s).replace(/\s+/g, " ");
  return t.length > max ? `${[...t].slice(0, max).join("").trimEnd()}…` : t;
};

// ── Hacerse pasar por KidStore ──
// Letras griegas y cirílicas que se ven igual que las nuestras («Рago verificado» con la Р rusa).
const TWINS: Record<string, string> = Object.fromEntries([..."аеорсухіѕкмтвнαορνικτυ"].map((c, i) => [c, "aeopcyxiskmtbhaopviktu"[i]]));
const plain = (s: string) => cleanText(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\u0370-\u04ff]/g, (c) => TWINS[c] ?? c);
const WHAT = "(?:pagos?|payment|comprobante|deposito|transferencia|yape|plin|paypal|binance|dinero|pedido|orden|order|compra)";
const DONE = "(?:verificad|confirmad|aprobad|validad|autorizad|acreditad|verified|confirmed|approved|validated)[oa]?s?";
const CLAIM = new RegExp(`\\b${WHAT}\\b[^.!?\\n]{0,30}\\b${DONE}\\b|\\b${DONE}\\b[^.!?\\n]{0,30}\\b${WHAT}\\b`);
/** «Pago verificado…» así, a secas y al empezar: es como hablan los avisos, no un cliente. */
const NOTICE = new RegExp(`^[^\\p{L}\\p{N}]*${WHAT}\\s+(?:\\p{L}+\\s+)?${DONE}(?!\\p{L})`, "u");
const US = /\bkid[\s_-]?store|\b(?:sistema|system|soporte|support|administrador|admin)\s*(?:[:·|–—]|kid)/;
const MARK = /[\u2705\u2611\u2713\u2714]/;

/** ¿Dice algo que solo podría decir KidStore? 2: lo firma como nuestro, le pone un visto o suena a aviso · 1: solo lo dice · 0: nada.
 *  Las preguntas («¿ya está verificado mi pago?») no cuentan. */
export function posing(text?: string | null): 0 | 1 | 2 {
  const s = plain(text ?? "");
  const said = (s.match(/[^.!?\n]*[.!?\n]|[^.!?\n]+/g) ?? []).some((x) => !x.includes("¿") && !/\?\s*$/.test(x) && CLAIM.test(x));
  return !said ? 0 : US.test(s) || MARK.test(s) || NOTICE.test(s) ? 2 : 1;
}
/** ¿Se llama como nosotros? */
const isUs = (name: string) => US.test(plain(name));

/** El nombre del cliente para mostrar arriba: si imita un aviso o a la tienda, no se repite en grande. */
export const shownName = (raw?: string | null) => { const n = cleanText(raw); return !n ? "Cliente" : posing(n) || isUs(n) ? "Cliente con nombre dudoso" : n; };

// ── Enlaces ──
const ROBLOX = ["roblox.com"], DISCORD = ["discord.gg", "discord.com", "discordapp.com"];
const KNOWN = [...ROBLOX, ...DISCORD, "kidstoreperu.com", "kidstoreperu.net", "kidstoreperu.pe", "epicgames.com", "fortnite.com"];

/** A dónde lleva de verdad cada enlace del texto. Lo de antes de la «@» («https://roblox.com@otra.web») no engaña: manda el sitio real. */
export function linkHosts(text?: string | null): string[] {
  const out = new Set<string>();
  for (const word of cleanText(text).split(/[\s<>"«»()|]+/)) {
    const scheme = /^([a-z][a-z0-9+.-]*):(?!\d)/i.exec(word)?.[1];
    if (!scheme && !/^www\./i.test(word) && !/^[^/@]*[a-z0-9-]\.[a-z]{2,}(?::\d+)?[/?#]/i.test(word)) continue;
    if (scheme && !/^https?$/i.test(scheme)) { if (/^(javascript|data|file|vbscript|blob)$/i.test(scheme) || word.includes("://")) out.add(`${scheme.toLowerCase()}:`); continue; }
    try { out.add(new URL(scheme ? word : `https://${word}`).hostname.toLowerCase().replace(/^www\./, "")); } catch { out.add(quote(word, 40)); }
  }
  return [...out];
}
const goesTo = (host: string, sites: string[]) => sites.some((s) => host === s || host.endsWith(`.${s}`));
/** Solo el perfil («tiktok.com/@ana»): TikTok tiene otros enlaces que saltan a cualquier web. */
const TIKTOK_PROFILE = /(^|[\s(«"])(?:https?:\/\/)?(?:www\.|m\.)?tiktok\.com\/@[\w.]{2,24}\/?(?:\?[^\s\\]*)?(?=[\s)»"]|$)/gi;
/** Sitios raros a los que lleva un texto del cliente (nada = sin enlaces, o de sitios conocidos). */
export const oddHosts = (text?: string | null) => linkHosts(cleanText(text).replace(TIKTOK_PROFILE, "$1 ")).filter((h) => !goesTo(h, KNOWN));

// ── Lo que no puede salir de la web ──
const PLATFORMS = new Set(Object.values(PLATFORM_LABELS));
/** Un servidor de la lista de la web, o un Zone ID. */
const SERVER = /^(?:[\p{L}/, ]{2,16}|\(?\d{1,6}\)?)$/u;

export interface Doubt { id: string; tone: "danger" | "warn"; text: string }
interface Written { slug?: string; label: string; key: string; value: string }

/** Lo dudoso de lo que escribió el comprador: su nombre, sus notas y los datos para la entrega. */
export function textDoubts({ name, notes, fields }: { name?: string; notes?: string; fields: Written[] }): Doubt[] {
  const out: Doubt[] = [], seen = new Set<string>();
  const add = (id: string, tone: Doubt["tone"], text: string) => { if (!seen.has(text)) { seen.add(text); out.push({ id: `${id}-${out.length}`, tone, text }); } };

  if (name && posing(name)) add("fake", "danger", `El nombre del cliente dice «${quote(name)}». Lo escribió él, no es un aviso nuestro: mira el pago en tu cuenta.`);
  else if (name && isUs(name)) add("fake", "warn", `El cliente se puso de nombre «${quote(name)}»: no es del equipo.`);
  if (name && oddHosts(name).length) add("link", "danger", `En el nombre puso un enlace a «${oddHosts(name)[0]}»: no lo abras.`);

  const said = posing(notes);
  if (said) add("fake", said === 2 ? "danger" : "warn", `En la nota escribió «${quote(notes!)}». Lo escribió el cliente, no es un aviso nuestro: mira el pago en tu cuenta.`);
  if (oddHosts(notes).length) add("link", "danger", `En la nota puso un enlace a «${oddHosts(notes)[0]}»: no lo abras.`);

  for (const f of fields) {
    // «maria.live» o «www.maria» son usuarios de TikTok, no enlaces. Si no puede ser un usuario, eso es lo que hay que decir.
    if (f.key === "gameName" && tiktokCoins(f.slug ?? "")) {
      if (!tiktokUser(f.value)) add("odd", "danger", `«${quote(f.value)}» no puede ser un usuario de TikTok: pregúntale cuál es antes de recargar.`);
      continue;
    }
    const pass = /^gamepass-\d+$/.test(f.slug ?? "") && (f.key === "link" || f.key === "user"), boost = /^discord-mejoras/.test(f.slug ?? "") && f.key === "link";
    const own = pass ? ROBLOX : boost ? DISCORD : KNOWN, odd = linkHosts(f.value).filter((h) => !goesTo(h, own));
    if (odd.length) add("link", "danger", pass || boost ? `El enlace no es de ${pass ? "Roblox" : "Discord"}: lleva a «${odd[0]}». No lo abras.` : `En «${f.label}» puso un enlace a «${odd[0]}»: no lo abras.`);
    if (posing(f.value)) add("fake", "danger", `En «${f.label}» escribió «${quote(f.value)}». No es un aviso nuestro.`);
    else if ((f.key === "platform" && !PLATFORMS.has(f.value)) || (f.key === "server" && !SERVER.test(f.value))) {
      add("odd", "warn", `En «${f.label}» llegó algo que la web no ofrece: «${quote(f.value)}».`);
    }
  }
  return out;
}

/** Lo mismo en la conversación: el último mensaje que imita un aviso y el último con un enlace raro. Aunque ya no se vean
 *  (escribió mucho después), hay que recordarlo antes de confirmar y de entregar. */
export function chatDoubts(messages: { from: string; text?: string }[]): Doubt[] {
  const his = messages.filter((m) => m.from === "customer" && m.text), out: Doubt[] = [];
  const fake = his.findLast((m) => posing(m.text) === 2), link = his.findLast((m) => oddHosts(m.text).length);
  if (fake) out.push({ id: "fake-chat", tone: "warn", text: `En el chat escribió «${quote(fake.text!)}». Lo escribió el cliente, no es un aviso nuestro: mira el pago en tu cuenta.` });
  if (link) out.push({ id: "link-chat", tone: "warn", text: `En el chat mandó un enlace a «${oddHosts(link.text)[0]}»: no lo abras ni escribas claves ahí.` });
  return out;
}
