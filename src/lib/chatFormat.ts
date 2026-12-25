// Negrita y cursiva en los mensajes del chat, escritas como en WhatsApp: *negrita*, _cursiva_ y *_las dos_*. Mismas reglas
// que el servidor (back: src/lib/chatFormat.js). Solo en los mensajes del equipo: lo que escribe el cliente se muestra tal cual.

export interface ChatToken { t: string; b?: true; i?: true }

// Un enlace y lo que va entre «» se dejan como están. La marca abre tras un espacio, un signo o un emoji, y cierra igual:
// «Ana_1», «2*3» o un enlace con guiones bajos no cambian.
const SPAN = /https?:\/\/[^\s<>"]+|«[^»\n]*»|(^|[\s(["'“‘¡¿\uFE0F\u20E3\p{Extended_Pictographic}\p{Emoji_Modifier}])(?:\*([^\s*](?:[^*\n]*[^\s*])?)\*|_([^\s_](?:[^_\n]*[^\s_])?)_)(?=$|[\s.,;:!?)\]…»"'”’\p{Extended_Pictographic}])/gu;
const BOTH = /^(?:_([^\s_](?:[^_\n]*[^\s_])?)_|\*([^\s*](?:[^*\n]*[^\s*])?)\*)$/;
const HIDE: Record<string, string> = { "*": "\uE000", _: "\uE001", "\\": "\uE002" };
const SHOW: Record<string, string> = { "\uE000": "*", "\uE001": "_", "\uE002": "\\" };

/** Los trozos y en qué letra del texto empieza cada uno (sin contar su marca). */
function scan(text: string): (ChatToken & { at: number })[] {
  const out: (ChatToken & { at: number })[] = [];
  let last = 0;
  for (const m of text.matchAll(SPAN)) {
    const inner = m[2] ?? m[3];
    if (!inner) continue;
    const open = m.index + m[1].length, both = BOTH.exec(inner);
    if (open > last) out.push({ t: text.slice(last, open), at: last });
    out.push(both ? { t: both[1] ?? both[2], at: open + 2, b: true, i: true } : m[2] ? { t: inner, at: open + 1, b: true } : { t: inner, at: open + 1, i: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last), at: last });
  return out;
}

/** Trozos del mensaje. `auto`: es un mensaje automático (los datos del cliente llegan protegidos con «\»). */
export function chatTokens(raw: string, auto = false): ChatToken[] {
  const text = auto ? raw.replace(/\\([\\*_])/g, (_, c: string) => HIDE[c]) : raw;
  return scan(text).map(({ t, b, i }) => ({ t: auto ? t.replace(/[\uE000-\uE002]/g, (c) => SHOW[c]) : t, ...(b && { b }), ...(i && { i }) }));
}

/** El mensaje sin marcas. */
export const plainChat = (raw: string, auto = false) => chatTokens(raw, auto).map((x) => x.t).join("");

/* ── Ctrl+B y Ctrl+I al escribir ───────────────────────────────────────────── */

interface Edit { text: string; from: number; to: number }
/** Una letra que se ve, su sitio en el texto con marcas y su formato. */
interface Cell { c: string; at: number; b: boolean; i: boolean }

const cellsOf = (line: string): Cell[] => scan(line).flatMap(({ t, at, b, i }) => t.split("").map((c, n) => ({ c, at: at + n, b: !!b, i: !!i })));

const CLOSERS = /^[\s.,;:!?)\]…»"'”’\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D]+/u;
const OPENERS = /[\s(["'“‘¡¿]+$/;
/** El texto con sus marcas otra vez. Quedan fuera de ellas los espacios y, pegado a otro trozo con formato, el signo o el
 *  emoji: «*_Hola_*_,_» no se vería. `edges`: desde dónde y hasta dónde llega cada letra, con la marca que tenga al lado. */
function write(cells: Cell[]): { text: string; edges: [number, number][] } {
  let text = "";
  const edges: [number, number][] = [], marked = (x?: Cell) => !!x && (x.b || x.i) && !!x.c.trim();
  for (let n = 0; n < cells.length;) {
    const { b, i } = cells[n];
    let end = n;
    while (end < cells.length && cells[end].b === b && cells[end].i === i) end += 1;
    const t = cells.slice(n, end).map((x) => x.c).join("");
    let lead = ((b || i) && marked(cells[n - 1]) ? CLOSERS.exec(t)?.[0] : null)?.length ?? t.length - t.trimStart().length;
    let tail = ((b || i) && marked(cells[end]) ? OPENERS.exec(t.slice(lead))?.[0] : null)?.length ?? t.length - t.trimEnd().length;
    if (lead + tail >= t.length) { lead = t.length; tail = 0; }
    const stop = t.length - tail, some = lead < stop, open = some ? (b ? "*" : "") + (i ? "_" : "") : "", close = open.split("").reverse().join("");
    for (let k = 0; k < t.length; k++) {
      const at = text.length + k + (k >= lead ? open.length : 0) + (k >= stop ? close.length : 0);
      edges.push([at - (k === lead ? open.length : 0), at + 1 + (k === stop - 1 ? close.length : 0)]);
      if (k < lead || k >= stop) cells[n + k] = { ...cells[n + k], b: false, i: false };
    }
    text += t.slice(0, lead) + open + t.slice(lead, stop) + close + t.slice(stop);
    n = end;
  }
  return { text, edges };
}

const alike = (x: Cell, y?: Cell) => !!y && x.c === y.c && (!x.c.trim() || (x.b === y.b && x.i === y.i));

/** Sin nada seleccionado: deja el cursor entre dos marcas, sale de las que ya estaban o quita las que quedaron vacías. */
function atCaret(text: string, at: number, mark: string, key: "b" | "i"): Edit {
  const start = text.lastIndexOf("\n", at - 1) + 1, stop = text.indexOf("\n", at), line = text.slice(start, stop < 0 ? undefined : stop), here = at - start;
  const put = (a: number, b: number, s: string, to: number): Edit => ({ text: text.slice(0, a) + s + text.slice(b), from: to, to });
  const empty = here > 0 && /[*_]/.test(line[here - 1]) && line[here] === line[here - 1]; // «*|*»
  if (empty && line[here] === mark) return put(at - 1, at + 1, "", at - 1);
  // Al final de lo que ya tiene formato: sale de él. En «*Ana |*» el espacio pasa afuera; con él dentro no se vería.
  const gap = line.slice(0, here).length - line.slice(0, here).trimEnd().length, end = here - gap;
  for (const close of [line.slice(here, here + 2), line.slice(here, here + 1)]) {
    if (!/^(?:\*_|_\*|\*|_)$/.test(close) || !close.includes(mark)) continue;
    if (scan(line.slice(0, end) + close).some((x) => x[key] && x.at + x.t.length === end)) return put(at - gap, at + close.length, close + line.slice(end, here), at + close.length);
  }
  // Dos marcas nuevas, solo si lo que se escriba se va a ver y nada de lo demás cambia (dentro de otra negrita, la rompería).
  const was = cellsOf(empty ? line.slice(0, here - 1) + line.slice(here + 1) : line), now = cellsOf(`${line.slice(0, here)}${mark}x${mark}${line.slice(here)}`);
  const k = now.findIndex((x) => x.at === here + 1), fits = k >= 0 && now[k][key] && now.length === was.length + 1 && was.every((x, n) => alike(x, now[n < k ? n : n + 1]));
  return fits ? put(at, at, mark + mark, at + 1) : { text, from: at, to: at };
}

/** Pone el formato a lo seleccionado o, si ya lo tenía todo, se lo quita. Si no se fuera a ver (media palabra, un enlace con
 *  guiones bajos), lo deja como está. `from` y `to`: qué queda seleccionado. */
export function toggleMark(text: string, from: number, to: number, mark: "*" | "_"): Edit {
  const same = { text, from, to }, key = mark === "*" ? "b" : "i";
  if (from === to) return atCaret(text, from, mark, key);
  let start = 0;
  const lines = text.split("\n").map((raw) => {
    const cells = cellsOf(raw), first = cells.findIndex((x) => x.at + start >= from && x.at + start < to);
    let a = first, b = first < 0 ? first : cells.findLastIndex((x) => x.at + start < to) + 1;
    start += raw.length + 1;
    if (a < 0) return { raw, cells, a: 0, b: 0 };
    while (a < b && !cells[a].c.trim()) a += 1;
    while (b > a && !cells[b - 1].c.trim()) b -= 1;
    // Un enlace o lo que va entre «» se marca entero: dentro no hay formato.
    if (a < b) for (const m of cells.map((x) => x.c).join("").matchAll(/https?:\/\/[^\s<>"]+|«[^»\n]*»/g)) {
      const end = m.index + m[0].length;
      if (m.index < b && end > a) { a = Math.min(a, m.index); b = Math.max(b, end); }
    }
    return { raw, cells, a, b };
  });
  const chosen = lines.flatMap((l) => l.cells.slice(l.a, l.b)).filter((x) => x.c.trim());
  if (!chosen.length) return same;
  // Los signos sueltos no cuentan: en «*Hola*, *Ana*» ya está todo en negrita.
  const words = chosen.filter((x) => !/[\p{P}\p{S}\p{Cs}\p{M}\u200D]/u.test(x.c)), add = !(words.length ? words : chosen).every((x) => x[key]);
  for (const l of lines) for (let n = l.a; n < l.b; n++) l.cells[n][key] = add;

  let out = "", first = -1, last = 0;
  for (const [n, l] of lines.entries()) {
    if (n) out += "\n";
    if (l.a === l.b) { out += l.raw; continue; }
    const w = write(l.cells), seen = cellsOf(w.text);
    if (seen.length !== l.cells.length || !l.cells.every((x, k) => alike(x, seen[k]))) return same;
    if (first < 0) first = out.length + w.edges[l.a][0];
    last = out.length + w.edges[l.b - 1][1];
    out += w.text;
  }
  return { text: out, from: first, to: last };
}
