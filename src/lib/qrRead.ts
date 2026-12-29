// Lee el QR de una captura de pantalla en el propio navegador (panel: el de inicio de sesión de TikTok), para que la imagen
// no se suba a ningún lado. Una captura no viene torcida ni en perspectiva; sí a cualquier escala (Windows al 125 %), en JPEG
// y con la página entera alrededor. Versiones 1 a 15. Se carga con import() solo cuando se pega una imagen.

import { QR_BLOCKS, QR_ECC, QR_LEVEL, QR_MASKS } from "@/lib/qr";

export interface Pixels { data: Uint8ClampedArray; width: number; height: number }
/** `look`: con qué versión, nivel de corrección y máscara está dibujado («3L6»). Con eso, qrMatrix lo repite cuadrito por cuadrito. */
export interface QrFound { text: string; look: string }

const FORMATS = Array.from({ length: 32 }, (_, kind) => {
  let r = kind;
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
  return ((kind << 10) | r) ^ 0x5412;
});

// ── Corrección de errores (Reed-Solomon) ──
const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
const inv = (a: number) => EXP[(255 - LOG[a]) % 255];
/** Polinomio (el índice es el grado) evaluado en x. */
const at = (p: number[], x: number) => p.reduceRight((a, c) => mul(a, x) ^ c, 0);

/** Corrige el bloque en su sitio. false: tiene más errores de los que se pueden arreglar. */
function repair(block: number[], ecc: number): boolean {
  const syndromes = () => Array.from({ length: ecc }, (_, i) => block.reduce((a, b) => mul(a, EXP[i]) ^ b, 0));
  const S = syndromes();
  if (S.every((s) => !s)) return true;
  // Berlekamp-Massey: el polinomio que dice dónde están los errores.
  let C = [1], B = [1], errors = 0, gap = 1, last = 1;
  for (let i = 0; i < ecc; i++) {
    let d = S[i];
    for (let j = 1; j <= errors; j++) d ^= mul(C[j] ?? 0, S[i - j]);
    if (!d) { gap++; continue; }
    const f = mul(d, inv(last)), next = [...C];
    B.forEach((b, j) => { next[j + gap] = (next[j + gap] ?? 0) ^ mul(f, b); });
    for (let j = 0; j < next.length; j++) next[j] ??= 0;
    if (2 * errors <= i) { B = C; errors = i + 1 - errors; last = d; gap = 1; } else gap++;
    C = next;
  }
  if (errors > ecc / 2) return false;
  const omega = Array.from({ length: ecc }, (_, i) => S.slice(0, i + 1).reduce((a, s, j) => a ^ mul(s, C[i - j] ?? 0), 0));
  const slope = C.map((c, i) => (i % 2 ? c : 0)).slice(1); // derivada
  for (let k = 0; k < block.length; k++) {
    const x = EXP[(255 - k) % 255];
    if (at(C, x)) continue;
    const d = at(slope, x);
    if (!d) return false;
    block[block.length - 1 - k] ^= mul(EXP[k], mul(at(omega, x), inv(d)));
  }
  return syndromes().every((s) => !s);
}

// ── De los cuadritos al texto ──
/** Figuras fijas de esa versión: ahí no hay datos. */
function fixedOf(v: number): (x: number, y: number) => boolean {
  const n = 17 + 4 * v, count = v === 1 ? 0 : Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (count * 2 - 2)) * 2;
  const align = Array.from({ length: count }, (_, i) => (i ? n - 7 - (count - 1 - i) * step : 6));
  return (x, y) => x === 6 || y === 6 || (x < 9 && y < 9) || (x >= n - 8 && y < 9) || (x < 9 && y >= n - 8)
    || (v >= 7 && ((x < 6 && y >= n - 11) || (y < 6 && x >= n - 11)))
    || align.some((ay) => Math.abs(y - ay) < 3 && align.some((ax) => Math.abs(x - ax) < 3
      && !((ax === 6 && (ay === 6 || ay === n - 7)) || (ay === 6 && ax === n - 7))));
}

function decode(M: boolean[][], v: number): QrFound | null {
  const n = M.length, bits15 = (on: (i: number) => boolean) => Array.from({ length: 15 }, (_, i) => +on(i) << i).reduce((a, b) => a | b);
  // El formato va escrito dos veces y aguanta 3 bits mal.
  const seen = [bits15((i) => (i < 6 ? M[i][8] : i < 8 ? M[i + 1][8] : i === 8 ? M[8][7] : M[8][14 - i])), bits15((i) => (i < 8 ? M[8][n - 1 - i] : M[n - 15 + i][8]))];
  const off = (a: number, b: number) => { let x = a ^ b, c = 0; for (; x; x &= x - 1) c++; return c; };
  const far = FORMATS.map((f) => Math.min(...seen.map((s) => off(s, f)))), best = Math.min(...far);
  if (best > 3) return null;
  const kind = far.indexOf(best), level = QR_LEVEL[kind >> 3], mask = QR_MASKS[kind & 7], fixed = fixedOf(v);

  const words: number[] = [];
  let word = 0, k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let s = 0; s < n; s++) for (let x = right; x > right - 2; x--) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - s : s;
      if (fixed(x, y)) continue;
      word = (word << 1) | +(M[y][x] !== mask(x, y));
      if (++k % 8 === 0) { words.push(word); word = 0; }
    }
  }
  // Los bloques vienen intercalados, y los últimos traen un byte más de datos.
  const ecc = QR_ECC[level][v - 1], blocks = QR_BLOCKS[level][v - 1], short = blocks - (words.length % blocks), len = Math.floor(words.length / blocks) - ecc;
  const D: number[][] = Array.from({ length: blocks }, () => []);
  let w = 0;
  for (let i = 0; i < len + 1 + ecc; i++) for (let b = 0; b < blocks; b++) if (i !== len || b >= short) D[b].push(words[w++]);
  if (!D.every((d) => repair(d, ecc))) return null;
  const text = read(D.flatMap((d) => d.slice(0, -ecc)), v);
  return text === null ? null : { text, look: `${v}${"LMQH"[level]}${kind & 7}` };
}

const ALNUM = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
/** Los datos en trozos: bytes, números o letras mayúsculas (los generadores los mezclan para ahorrar sitio). */
function read(data: number[], v: number): string | null {
  let p = 0;
  const left = () => data.length * 8 - p;
  const take = (n: number) => { let r = 0; for (; n > 0; n--, p++) r = (r << 1) | ((data[p >> 3] >> (7 - (p & 7))) & 1); return r; };
  const out: number[] = [], add = (s: string) => { for (const c of s) out.push(c.charCodeAt(0)); };
  while (left() >= 4) {
    const mode = take(4), big = v >= 10;
    if (!mode) break;
    if (mode === 7) { take(8); continue; } // qué letras usa: todos los que interesan son UTF-8 o ASCII
    if (![1, 2, 4].includes(mode)) return null;
    let n = take(mode === 4 ? (big ? 16 : 8) : (mode === 1 ? 10 : 9) + (big ? 2 : 0));
    if (left() < n * (mode === 4 ? 8 : mode === 1 ? 10 / 3 : 5.5)) return null;
    if (mode === 4) for (; n > 0; n--) out.push(take(8));
    else if (mode === 1) for (; n > 0; n -= 3) { const c = Math.min(3, n); add(String(take(c * 3 + 1)).padStart(c, "0")); }
    else for (; n > 0; n -= 2) { const a = take(n > 1 ? 11 : 6); add(n > 1 ? (ALNUM[Math.floor(a / 45)] ?? "") + ALNUM[a % 45] : ALNUM[a] ?? ""); }
  }
  return out.length ? new TextDecoder().decode(new Uint8Array(out)) : null;
}

// ── De la imagen a los cuadritos ──
interface Corner { x: number; y: number; size: number; hits: number }

/** ¿Cinco tramos seguidos con la forma de una esquina (1:1:3:1:1)? Devuelve lo que mide un cuadrito, o 0. */
function ratio(r: ArrayLike<number>): number {
  const size = (r[0] + r[1] + r[2] + r[3] + r[4]) / 7, slack = Math.max(size * 0.6, 1);
  if (size < 1.4) return 0;
  return Math.abs(r[0] - size) < slack && Math.abs(r[1] - size) < slack && Math.abs(r[3] - size) < slack && Math.abs(r[4] - size) < slack
    && Math.abs(r[2] - 3 * size) < Math.max(size * 1.2, 1.5) ? size : 0;
}

/** Las esquinas que se ven con ese corte entre claro y oscuro. */
function corners(L: Uint8Array, w: number, h: number, cut: number, flip: boolean): Corner[] {
  const dark = (i: number) => (L[i] < cut) !== flip;
  const found: Corner[] = [], runs = new Int32Array(5);
  /** Mide la esquina a lo largo de una línea que pasa por (x, y): centro y tamaño, o null. */
  const cross = (x: number, y: number, down: boolean, max: number): { c: number; size: number } | null => {
    const step = down ? w : 1, p = down ? y : x, end = down ? h : w, base = y * w + x - p * step, r = [0, 0, 0, 0, 0];
    let a = p, b = p + 1;
    for (let k = 2; k >= 0; k--) while (a >= 0 && dark(base + a * step) === (k % 2 === 0) && r[k] <= max) { r[k]++; a--; }
    const start = a + 1;
    for (let k = 2; k < 5; k++) while (b < end && dark(base + b * step) === (k % 2 === 0) && r[k] <= max * 2) { r[k]++; b++; }
    const size = ratio(r);
    return size ? { c: start + r[0] + r[1] + r[2] / 2, size } : null;
  };
  for (let y = 0, skip = 1 + Math.floor(h / 900); y < h; y += skip) {
    runs.fill(0);
    let on = false;
    for (let x = 0, i = y * w; x <= w; x++, i++) {
      if (x < w && dark(i) === on) { runs[4]++; continue; }
      const size = on ? ratio(runs) : 0;
      if (size) {
        const cx = Math.floor(x - runs[4] - runs[3] - runs[2] / 2), max = size * 3 + 2, v = cross(cx, y, true, max);
        const u = v && Math.abs(v.size - size) < size * 0.4 + 0.5 ? cross(cx, Math.floor(v.c), false, max) : null;
        if (u && v) {
          const same = found.find((c) => Math.abs(c.x - u.c) < c.size * 1.5 && Math.abs(c.y - v.c) < c.size * 1.5), s = (u.size + v.size) / 2;
          if (same) { const k = ++same.hits; same.x += (u.c - same.x) / k; same.y += (v.c - same.y) / k; same.size += (s - same.size) / k; }
          else found.push({ x: u.c, y: v.c, size: s, hits: 1 });
        }
      }
      runs.copyWithin(0, 1); runs[4] = 1; on = !on;
    }
  }
  return found.sort((a, b) => b.hits - a.hits).slice(0, 40); // una página con muchos dibujos no debe costar un rato
}

/** Lee cada cuadrito entre las tres esquinas. El claro y el oscuro se miden en la propia esquina: así da igual el brillo. */
function sample(L: Uint8Array, w: number, h: number, a: Corner, b: Corner, c: Corner, v: number): boolean[][] | null {
  const n = 17 + 4 * v, ux = (b.x - a.x) / (n - 7), uy = (b.y - a.y) / (n - 7), vx = (c.x - a.x) / (n - 7), vy = (c.y - a.y) / (n - 7);
  const near = Math.max(0, Math.round(Math.min(ux, vy) * 0.2)); // cuántos píxeles alrededor del centro
  const light = (mx: number, my: number) => {
    const x = Math.floor(a.x + (mx - 3) * ux + (my - 3) * vx), y = Math.floor(a.y + (mx - 3) * uy + (my - 3) * vy);
    let sum = 0, k = 0;
    for (let j = Math.max(0, y - near); j <= Math.min(h - 1, y + near); j++) for (let i = Math.max(0, x - near); i <= Math.min(w - 1, x + near); i++) { sum += L[j * w + i]; k++; }
    return k ? sum / k : 0;
  };
  const ring = [1, 2, 3, 4, 5], white = ring.reduce((s, i) => s + light(i, 1) + light(1, i), 0) / 10, black = light(3, 3), cut = (white + black) / 2;
  const M = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (light(x, y) < cut) === (black < white)));
  // Las dos líneas de puntos: si no alternan, no era un QR (o no de esa versión).
  let good = 0;
  for (let i = 8; i < n - 8; i++) good += +(M[6][i] === (i % 2 === 0)) + +(M[i][6] === (i % 2 === 0));
  return good >= (n - 16) * 2 * 0.8 ? M : null;
}

function* codes(L: Uint8Array, w: number, h: number, cut: number, flip: boolean): Generator<QrFound> {
  const list = corners(L, w, h, cut, flip);
  for (const a of list) for (const b of list) {
    const dx = b.x - a.x, m = (a.size + b.size) / 2;
    if (dx < m * 12 || Math.abs(b.y - a.y) > m * 2 || Math.abs(a.size - b.size) > m * 0.4) continue;
    for (const c of list) {
      const dy = c.y - a.y;
      if (dy < m * 12 || Math.abs(c.x - a.x) > m * 2 || Math.abs(dx - dy) > m * 3 || Math.abs(c.size - m) > m * 0.4) continue;
      const guess = Math.round(((dx + dy) / 2 / m - 10) / 4);
      for (const v of [guess, guess - 1, guess + 1]) {
        const M = v >= 1 && v <= 15 ? sample(L, w, h, a, b, c, v) : null, found = M && decode(M, v);
        if (found) { yield found; break; }
      }
    }
  }
}

/** El QR de una imagen, o null si no hay ninguno. Con `want`, el primero que cumpla (en una captura de toda la pantalla
 *  puede haber más de uno); si ninguno cumple, el primero que se leyó. */
export function scanQr({ data, width: w, height: h }: Pixels, want?: (text: string) => boolean): QrFound | null {
  const L = new Uint8Array(w * h), count = new Uint32Array(256);
  for (let i = 0, p = 0; i < L.length; i++, p += 4) {
    const g = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8; // lo transparente cuenta como blanco
    L[i] = data[p + 3] === 255 ? g : 255 - (((255 - g) * data[p + 3]) >> 8);
    count[L[i]]++;
  }
  // Primero la mitad entre lo más oscuro y lo más claro; luego otros cortes, por si el QR es apagado y la página no.
  const share = (q: number) => { let s = 0, i = 0; for (; i < 255 && (s += count[i]) < L.length * q; i++); return i; };
  const middle = (share(0.005) + share(0.995)) >> 1;
  let first: QrFound | null = null;
  for (const flip of [false, true]) for (const cut of new Set([middle, 128, 80, 176, 48, 208])) {
    for (const found of codes(L, w, h, cut, flip)) {
      if (!want || want(found.text)) return found;
      first ??= found;
    }
  }
  return first;
}
