// Código QR mínimo (texto en bytes, versiones 1 a 15), dibujado en el propio navegador: la clave del segundo paso (pestaña
// Seguridad) no sale del equipo. Comprobado contra otro generador en tests/segundo-paso.test.mjs y tests/qrRead.test.mjs.

/** Por nivel de corrección (L, M, Q, H) y versión: bytes de corrección de cada bloque y cuántos bloques hay. */
export const QR_ECC = [
  [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22], [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24],
  [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30], [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24],
];
export const QR_BLOCKS = [
  [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6], [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10],
  [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12], [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18],
];
/** Los 2 bits del formato: 00 = M · 01 = L · 10 = H · 11 = Q. Sirve igual de nivel a bits y de bits a nivel. */
export const QR_LEVEL = [1, 0, 3, 2];
export const QR_MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + (y >> 1)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
const ALIGN = [[], [], [18], [22], [26], [30], [34], [22, 38], [24, 42], [26, 46], [28, 50], [30, 54], [32, 58], [34, 62],
  [26, 46, 66], [26, 48, 70]].map((a) => (a.length ? [6, ...a] : a));

/** Módulos libres para datos y corrección en esa versión. */
const room = (v: number) => {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
};

// Aritmética del cuerpo finito que usa la corrección de errores (Reed-Solomon).
const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const mul = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

/**
 * Los cuadritos del QR de ese texto: corrección M, la versión más chica en que cabe y la máscara 3 (cualquiera vale para los
 * lectores). `look` («3L6»: versión, nivel y máscara, tal como los da scanQr) lo dibuja igual que otro QR del mismo texto.
 */
export function qrMatrix(text: string, look?: string | null): boolean[][] {
  const data = [...new TextEncoder().encode(text)];
  const like = /^([1-9]|1[0-5])([LMQH])([0-7])$/.exec(look ?? "");
  let level = like ? "LMQH".indexOf(like[2]) : 1, mask = like ? +like[3] : 3, v = like ? +like[1] : 1;
  const capacity = (k: number) => Math.floor(room(k) / 8) - QR_ECC[level][k - 1] * QR_BLOCKS[level][k - 1];
  const fits = (k: number) => 4 + (k < 10 ? 8 : 16) + data.length * 8 <= capacity(k) * 8;
  if (like && !fits(v)) { level = 1; mask = 3; v = 1; } // así no cabe: como siempre
  while (v <= 15 && !fits(v)) v++;
  if (v > 15) throw new Error("Texto demasiado largo para el QR");

  // 1. Datos en bits, con relleno.
  const bits: number[] = [];
  const put = (n: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((n >> i) & 1); };
  put(4, 4);
  put(data.length, v < 10 ? 8 : 16);
  data.forEach((b) => put(b, 8));
  put(0, Math.min(4, capacity(v) * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const words: number[] = [];
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; words.length < capacity(v); pad ^= 0xec ^ 0x11) words.push(pad);

  // 2. Corrección de errores por bloques, e intercalado.
  const e = QR_ECC[level][v - 1], blocks = QR_BLOCKS[level][v - 1], total = Math.floor(room(v) / 8);
  const short = blocks - (total % blocks), len = Math.floor(total / blocks) - e;
  let gen = [1];
  for (let i = 0; i < e; i++) { const g = [...gen, 0]; gen.forEach((c, j) => { g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const D: number[][] = [], E: number[][] = [];
  for (let b = 0, k = 0; b < blocks; b++) {
    const d = words.slice(k, (k += len + (b < short ? 0 : 1)));
    const rest = [...d, ...Array<number>(e).fill(0)];
    for (let i = 0; i < d.length; i++) { const f = rest[i]; if (f) gen.forEach((g, j) => { rest[i + j] ^= mul(g, f); }); }
    D.push(d); E.push(rest.slice(d.length));
  }
  const out: number[] = [];
  for (let i = 0; i <= len; i++) D.forEach((d) => { if (i < d.length) out.push(d[i]); });
  for (let i = 0; i < e; i++) E.forEach((d) => out.push(d[i]));

  // 3. Figuras fijas: esquinas, líneas de puntos y datos de formato y versión.
  const n = 17 + 4 * v;
  const M = Array.from({ length: n }, () => Array<boolean>(n).fill(false)), fixed = M.map((r) => [...r]);
  const set = (x: number, y: number, on: boolean) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = on; fixed[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  for (const ax of ALIGN[v]) for (const ay of ALIGN[v]) {
    if ((ax === 6 && (ay === 6 || ay === n - 7)) || (ay === 6 && ax === n - 7)) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }
  {
    const kind = (QR_LEVEL[level] << 3) | mask;
    let r = kind;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((kind << 10) | r) ^ 0x5412, bit = (i: number) => ((f >> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, true);
  }
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const f = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const on = ((f >> i) & 1) === 1, a = n - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, on); set(c, a, on); }
  }

  // 4. Los datos, en zigzag desde la esquina de abajo a la derecha, ya con la máscara.
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let s = 0; s < n; s++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - s : s;
      if (fixed[y][x]) continue;
      const on = k < out.length * 8 && ((out[k >> 3] >> (7 - (k & 7))) & 1) === 1;
      M[y][x] = on !== QR_MASKS[mask](x, y);
      k++;
    }
  }
  return M;
}

/** Un solo trazo para el SVG: <svg viewBox={`-3 -3 ${n + 6} ${n + 6}`}><path d={…} /></svg>, sobre fondo blanco. */
export const qrPath = (m: boolean[][]) =>
  m.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
