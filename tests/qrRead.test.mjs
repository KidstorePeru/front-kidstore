// Lector de QR del panel (src/lib/qrRead.ts): lee capturas de pantalla de la página de inicio de sesión de TikTok sin subirlas.
// Los QR salen de src/lib/qr.ts y de un generador propio de esta prueba, con todos los niveles, máscaras y versiones 1 a 15.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tiktokQrUrl } from "../src/lib/tiktok.ts";
import { loadPage } from "./paginas.mjs";

const { qrMatrix } = await loadPage("lib/qr.ts"), { scanQr } = await loadPage("lib/qrRead.ts");
const readQr = (img, want) => scanQr(img, want)?.text ?? null;

const sharp = await import("sharp").then((m) => m.default, () => null); // viene con Next: solo para el JPEG y los PNG de verdad
const SHORT = "https://www.tiktok.com/t/ZAbCdEfGh-1x/"; // versión 3
const LONG = `https://www.tiktok.com/passport/web/scan_index/?aid=1459&append_common_params=1&hide_nav_bar=1&next_url=https%3A%2F%2Fwww.tiktok.com%2Fpassport%2Fweb%2Fscan_qrcode%2F&qr_source_aid=1459&token=${"AbCdEfGh1234567890-_".repeat(2)}xyz_my`; // versión 11

// ── Generador de la prueba: tabla 9 de la norma («bloques x datos», cortos + largos) ──
const TABLE = {
  L: "1x19 1x34 1x55 1x80 1x108 2x68 2x78 2x97 2x116 2x68+2x69 4x81 2x92+2x93 4x107 3x115+1x116 5x87+1x88",
  M: "1x16 1x28 1x44 2x32 2x43 4x27 4x31 2x38+2x39 3x36+2x37 4x43+1x44 1x50+4x51 6x36+2x37 8x37+1x38 4x40+5x41 5x41+5x42",
  Q: "1x13 1x22 2x17 2x24 2x15+2x16 4x19 2x14+4x15 4x18+2x19 4x16+4x17 6x19+2x20 4x22+4x23 4x20+6x21 8x20+4x21 11x16+5x17 5x24+7x25",
  H: "1x9 1x16 2x13 4x9 2x11+2x12 4x15 4x13+1x14 4x14+2x15 4x12+4x13 6x15+2x16 3x12+8x13 7x14+4x15 12x11+4x12 11x12+5x13 11x12+7x13",
};
const TOTAL = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346, 404, 466, 532, 581, 655];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];
const MASKS = [(i, j) => (i + j) % 2, (i) => i % 2, (i, j) => j % 3, (i, j) => (i + j) % 3, (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2, (i, j) => ((i * j) % 2) + ((i * j) % 3), (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2, (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2];
const gf = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = (a << 1) ^ (a & 128 ? 0x11d : 0); } return r; };
const bytes = (t, v) => [...(4).toString(2).padStart(4, "0"), ...new TextEncoder().encode(t).length.toString(2).padStart(v < 10 ? 8 : 16, "0"), ...[...new TextEncoder().encode(t)].flatMap((b) => [...b.toString(2).padStart(8, "0")])].join("");

function make(v, level, mask, bits) {
  const blocks = TABLE[level].split(" ")[v - 1].split("+").flatMap((s) => { const [n, d] = s.split("x").map(Number); return Array(n).fill(d); });
  const room = blocks.reduce((a, b) => a + b, 0), ecc = Math.floor((TOTAL[v - 1] - room) / blocks.length), n = 17 + 4 * v;
  assert.equal(room + ecc * blocks.length, TOTAL[v - 1], `${v}${level}`);
  assert.ok(bits.length <= room * 8, `no cabe en ${v}${level}`);
  bits = bits.padEnd(Math.min(room * 8, bits.length + 4), "0"); bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, "0");
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let k = 0; data.length < room; k++) data.push(k % 2 ? 0x11 : 0xec);
  let gen = [1], root = 1;
  for (let i = 0; i < ecc; i++, root = gf(root, 2)) { const g = [...gen, 0]; gen.forEach((c, j) => { g[j + 1] ^= gf(c, root); }); gen = g; }
  let at = 0;
  const D = blocks.map((d) => data.slice(at, (at += d)));
  const E = D.map((d) => { const r = [...d, ...Array(ecc).fill(0)]; d.forEach((_, i) => { const f = r[i]; gen.forEach((g, j) => { r[i + j] ^= gf(g, f); }); }); return r.slice(d.length); });
  const words = [];
  for (let i = 0; i < Math.max(...blocks); i++) for (const d of D) if (i < d.length) words.push(d[i]);
  for (let i = 0; i < ecc; i++) for (const e of E) words.push(e[i]);

  const g = Array.from({ length: n }, () => Array(n).fill(null)), put = (r, c, on) => { if (r >= 0 && c >= 0 && r < n && c < n) g[r][c] = !!on; };
  for (let i = 0; i < n; i++) { put(6, i, i % 2 === 0); put(i, 6, i % 2 === 0); }
  for (const [r, c] of [[3, 3], [3, n - 4], [n - 4, 3]]) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const d = Math.max(Math.abs(i), Math.abs(j)); put(r + i, c + j, d < 2 || d === 3); }
  for (const r of ALIGN[v - 1]) for (const c of ALIGN[v - 1]) if (!((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6))) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) put(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  let f = ({ L: 1, M: 0, Q: 3, H: 2 }[level] << 3) | mask, rest = f << 10;
  for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
  f = ((f << 10) | rest) ^ 0x5412;
  const F = [...f.toString(2).padStart(15, "0")].map(Number); // del bit 14 al 0
  [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]].forEach(([r, c], i) => put(r, c, F[i]));
  for (let i = 0; i < 7; i++) put(n - 1 - i, 8, F[i]);
  for (let i = 7; i < 15; i++) put(8, n - 15 + i, F[i]);
  put(n - 8, 8, 1);
  if (v >= 7) { let q = v << 12; for (let i = 17; i >= 12; i--) if ((q >> i) & 1) q ^= 0x1f25 << (i - 12); q |= v << 12; for (let i = 0; i < 18; i++) { const on = (q >> i) & 1, a = Math.floor(i / 3), b = n - 11 + (i % 3); put(a, b, on); put(b, a, on); } }
  let k = 0, up = true;
  for (let c = n - 1; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let s = 0; s < n; s++) for (const cc of [c, c - 1]) { const r = up ? n - 1 - s : s; if (g[r][cc] !== null) continue; const bit = k < words.length * 8 ? (words[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; g[r][cc] = bit !== +(MASKS[mask](r, cc) === 0); } }
  return g;
}

// ── De los cuadritos a una captura ──
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const blank = (width, height, [r, g, b] = [255, 255, 255]) => { const data = new Uint8ClampedArray(width * height * 4); for (let i = 0; i < data.length; i += 4) { data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; } return { data, width, height }; };
const rect = (img, x0, y0, w, h, [r, g, b]) => { for (let y = Math.max(0, y0); y < Math.min(img.height, y0 + h); y++) for (let x = Math.max(0, x0); x < Math.min(img.width, x0 + w); x++) { const i = (y * img.width + x) * 4; img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; } };
/** Dibuja el QR con cuadritos de `size` píxeles (también con decimales: cada píxel mezcla lo que le toca de cada uno). */
function stamp(img, m, x0, y0, size, { on = [0, 0, 0], off = [255, 255, 255], quiet = 4 } = {}) {
  const n = m.length, side = Math.round((n + quiet * 2) * size), cover = (p) => { const a = p / size - quiet, b = (p + 1) / size - quiet, i = Math.floor(a); return Math.floor(b - 1e-9) === i ? [[i, 1]] : [[i, (i + 1 - a) / (b - a)], [i + 1, (b - i - 1) / (b - a)]]; };
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    let dark = 0;
    for (const [r, a] of cover(y)) for (const [c, b] of cover(x)) if (m[r]?.[c]) dark += a * b;
    const i = ((y0 + y) * img.width + x0 + x) * 4;
    for (let k = 0; k < 3; k++) img.data[i + k] = off[k] + (on[k] - off[k]) * dark;
  }
  return img;
}
const alone = (m, size = 4, o = {}) => { const s = Math.round((m.length + (o.quiet ?? 4) * 2) * size); return stamp(blank(s, s), m, 0, 0, size, o); };
/** Una página de TikTok en una pantalla: barra, letras, botones y la tarjeta con el QR. */
function page(m, { w = 1920, h = 1080, dark = false, size = 4, x = 800, y = 300 } = {}) {
  const bg = dark ? [18, 18, 18] : [255, 255, 255], ink = dark ? [230, 230, 230] : [22, 24, 35], img = blank(w, h, bg);
  rect(img, 0, 0, w, 80, dark ? [40, 40, 40] : [222, 225, 230]);
  for (let i = 0; i < 900; i++) rect(img, Math.floor(rnd() * w), 90 + Math.floor(rnd() * (h - 90)), 1 + Math.floor(rnd() * 14), 1 + Math.floor(rnd() * 14), rnd() < 0.8 ? ink : [254, 44, 85]);
  for (let i = 0; i < 6; i++) rect(img, 60 + i * 40, 20, 24, 24, ink); // iconos cuadrados
  return stamp(img, m, x, y, size);
}
const each = (img, f) => { for (let i = 0; i < img.data.length; i += 4) for (let k = 0; k < 3; k++) img.data[i + k] = f(img.data[i + k]); return img; };

test("ida y vuelta con el QR que dibuja la web, en varios tamaños y márgenes", () => {
  for (const text of ["hola", SHORT, LONG, "Tildes: ñandú · 日本 · 🎁", "x".repeat(412)]) for (const size of [2, 3, 5, 9]) for (const quiet of [1, 4]) {
    assert.equal(readQr(alone(qrMatrix(text), size, { quiet })), text, `${text.length} letras, ${size} px, margen ${quiet}`);
  }
});

test("todas las versiones (1 a 15), niveles y máscaras; con su `look` se vuelve a dibujar idéntico", () => {
  assert.deepEqual(make(3, "M", 3, bytes(SHORT, 3)), qrMatrix(SHORT)); // los dos generadores dibujan lo mismo
  assert.deepEqual(make(11, "M", 3, bytes(LONG, 11)), qrMatrix(LONG));
  for (let v = 1; v <= 15; v++) for (const level of "LMQH") for (let mask = 0; mask < 8; mask++) {
    const text = `${v}${level}${mask}`.padEnd(TABLE[level].split(" ")[v - 1].split("+").reduce((a, s) => a + s.split("x")[0] * s.split("x")[1], 0) - (v < 10 ? 2 : 3), "kidstore/").slice(0, 400);
    const look = `${v}${level}${mask}`, seen = make(v, level, mask, bytes(text, v));
    assert.deepEqual(scanQr(alone(seen, 3)), { text, look }, look);
    assert.deepEqual(qrMatrix(text, look), seen, look);
  }
});

test("un `look` que falta, está mal escrito o en el que el texto no cabe: el dibujo de siempre", () => {
  for (const look of [undefined, null, "", "0L1", "16L1", "3X1", "3L8", "3L66", " 3L6", "1H0", "2L6"]) assert.deepEqual(qrMatrix(SHORT, look), qrMatrix(SHORT), String(look));
  assert.notDeepEqual(qrMatrix(SHORT, "3L6"), qrMatrix(SHORT)); // así dibuja TikTok los suyos: antes el cliente veía otro
});

test("escalas que no son enteras (Windows al 125 %, zoom del navegador)", () => {
  for (const text of [SHORT, LONG]) for (const size of [2.5, 2.8, 3.125, 3.75, 4.4, 5.6, 7.35, 11.3]) assert.equal(readQr(alone(qrMatrix(text), size)), text, `${text.length} letras a ${size} px`);
});

test("en la página entera de TikTok, clara u oscura, y en la pantalla de un celular", () => {
  for (const text of [SHORT, LONG]) for (const dark of [false, true]) {
    assert.equal(readQr(page(qrMatrix(text), { dark, size: 3.75, x: 731, y: 293 })), text);
    assert.equal(readQr(page(qrMatrix(text), { dark, w: 1170, h: 2532, size: 10.5, x: 200, y: 900 })), text);
  }
});

test("con ruido, poco brillo, colores apagados o invertido", () => {
  for (const text of [SHORT, LONG]) {
    const m = qrMatrix(text);
    assert.equal(readQr(each(page(m), (v) => v + (rnd() - 0.5) * 90)), text, "ruido");
    assert.equal(readQr(each(page(m), (v) => v * 0.35)), text, "poco brillo");
    assert.equal(readQr(each(page(m), (v) => 150 + v * 0.4)), text, "lavado");
    assert.equal(readQr(stamp(blank(900, 900, [255, 255, 255]), m, 100, 100, 5, { on: [22, 24, 35], off: [120, 120, 120] })), text, "gris dentro de una página blanca");
    assert.equal(readQr(alone(m, 4, { on: [255, 255, 255], off: [0, 0, 0] })), text, "invertido");
  }
});

test("en JPEG, como lo guardan algunos programas de captura", { skip: !sharp }, async () => {
  for (const text of [SHORT, LONG]) for (const [size, quality] of [[3.75, 80], [4, 60], [6.2, 40]]) {
    const { data, width, height } = page(qrMatrix(text), { size }), jpg = await sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).jpeg({ quality }).toBuffer();
    const out = await sharp(jpg).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(readQr({ data: new Uint8ClampedArray(out.data), width: out.info.width, height: out.info.height }), text, `${text.length} letras, ${size} px, calidad ${quality}`);
  }
});

test("con el logo encima se corrige; con demasiado tapado, null y nunca un texto a medias", () => {
  for (const [level, side] of [["M", 5], ["Q", 8], ["H", 9]]) {
    const v = 6, m = make(v, level, 5, bytes(SHORT, v)), n = m.length, a = (n - side) >> 1, cover = (s) => m.map((r, y) => r.map((on, x) => (x >= ((n - s) >> 1) && x < ((n - s) >> 1) + s && y >= ((n - s) >> 1) && y < ((n - s) >> 1) + s ? (x + y) % 2 === 0 : on)));
    assert.ok(a > 0);
    assert.equal(readQr(alone(cover(side), 4)), SHORT, level);
    assert.equal(readQr(alone(cover(24), 4)), null, level);
  }
});

test("números y mayúsculas mezclados con bytes (así ahorran sitio algunos generadores)", () => {
  const b = (n, len) => n.toString(2).padStart(len, "0"), A = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
  const text = "HTTPS://A-9ab1234567", up = "HTTPS://A-9";
  let bits = b(7, 4) + b(26, 8) + b(2, 4) + b(up.length, 9);
  for (let i = 0; i < up.length; i += 2) bits += i + 1 < up.length ? b(A.indexOf(up[i]) * 45 + A.indexOf(up[i + 1]), 11) : b(A.indexOf(up[i]), 6);
  bits += bytes("ab", 3) + b(1, 4) + b(7, 10) + b(123, 10) + b(456, 10) + b(7, 4);
  assert.equal(readQr(alone(make(3, "M", 0, bits))), text);
});

test("con varios QR en la pantalla, el que se busca; si no está, el que haya", () => {
  const img = stamp(page(qrMatrix("https://web.whatsapp.com/otro"), { x: 200, y: 200 }), qrMatrix(LONG), 1100, 400, 4);
  assert.equal(readQr(img, (t) => t.startsWith("https://www.tiktok.com/")), LONG);
  assert.ok([LONG, "https://web.whatsapp.com/otro"].includes(readQr(img)));
  assert.equal(readQr(alone(qrMatrix("hola")), () => false), "hola");
});

test("sin QR devuelve null y no tarda", async () => {
  assert.equal(readQr(blank(0, 0)), null);
  assert.equal(readQr(blank(3, 3)), null);
  const clear = blank(50, 50); clear.data.fill(0);
  assert.equal(readQr(clear), null);
  const without = page([[false]]), noise = each(blank(1920, 1080), () => rnd() * 255);
  for (const img of [without, noise]) { const t = performance.now(); assert.equal(readQr(img), null); assert.ok(performance.now() - t < 3000, `${Math.round(performance.now() - t)} ms`); }
  if (!sharp) return;
  const dir = fileURLToPath(new URL("../public/", import.meta.url)), files = readdirSync(dir, { recursive: true }).filter((f) => /\.png$/i.test(f));
  assert.ok(files.length > 20);
  for (const f of files.filter((f, i) => i % 5 === 0 || /-qr\.png$/.test(f))) { // una muestra: con todos tarda 8 s
    const { data, info } = await sharp(dir + f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), t = performance.now();
    const text = readQr({ data: new Uint8ClampedArray(data), width: info.width, height: info.height });
    // Los QR de verdad que ya hay en la web son los de los métodos de pago: se leen, y ninguno pasa por uno de TikTok.
    if (/-qr\.png$/.test(f)) { assert.ok(text, f); assert.equal(tiktokQrUrl(text), null, f); } else assert.equal(text, null, f);
    assert.ok(performance.now() - t < 3000, `${f}: ${Math.round(performance.now() - t)} ms`);
  }
});
