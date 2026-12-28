// Capturas que salen en blanco o cortadas (src/lib/paymentProof.ts → prepareProof): no se envían sin avisar, y una captura
// buena nunca se rechaza porque el celular no pueda dibujarla (el cliente ya pagó). El navegador se imita aquí: `paints`
// dice cuánto se dibuja en cada intento (0 = nada, 1 = entera), con qué imagen y si el lienzo es el que no usa la parte gráfica.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { imageFile, isBlankImage, prepareProof, proofProblem, undrawnShare } from "../src/lib/paymentProof.ts";

const rows = (n, w, color, a = 255) => Array.from({ length: n }, () => { const d = new Uint8ClampedArray(w * 4); for (let i = 0; i < d.length; i += 4) d.set([...color, a], i); return d; });
const ink = (row, from, n, color, a = 255) => { for (let i = from; i < from + n; i++) row.set([...color, a], i * 4); };
const WHITE = [255, 255, 255], DARK = [34, 34, 34], PURPLE = [116, 34, 132];

test("en blanco: de un solo color, con ruido leve o transparente; con un renglón de letras, ya no", () => {
  for (const c of [WHITE, [0, 0, 0], PURPLE]) assert.equal(isBlankImage(rows(200, 720, c)), true, String(c));
  assert.equal(isBlankImage(rows(200, 720, [0, 0, 0], 0)), true);
  const noisy = rows(200, 720, WHITE);
  noisy.forEach((d, y) => { for (let i = 0; i < d.length; i += 4) d[i] -= (i / 4 + y) % 7; });
  assert.equal(isBlankImage(noisy), true);
  for (const n of [50, 200, 1250]) { // un recorte, una captura y un recibo larguísimo: basta un renglón
    const one = rows(n, 600, WHITE); for (const k of [0, 1, 2]) ink(one[20 + k], 90, 12, DARK);
    assert.equal(isBlankImage(one), false, String(n));
  }
  const clear = rows(200, 720, [0, 0, 0], 0); for (let y = 40; y < 60; y++) ink(clear[y], 30, 8, [0, 0, 0]); // PNG transparente con letras negras
  assert.equal(isBlankImage(clear), false);
});

test("cortada: se mide lo que quedó sin dibujar abajo", () => {
  const cut = rows(200, 100, PURPLE); for (let y = 50; y < 200; y++) cut[y].fill(0);
  assert.equal(undrawnShare(cut), 0.75);
  assert.equal(undrawnShare(rows(200, 100, WHITE)), 0); assert.equal(undrawnShare(rows(200, 100, WHITE, 0)), 1);
});

const bytes = (...parts) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...Buffer.from(p, "latin1")] : [...p])));
const PNG = bytes([0x89], "PNG\r\n\x1a\n", "datos", [0, 0, 0, 0], "IEND", [1, 2, 3, 4]);
// Con su miniatura dentro (que lleva su propio final de imagen).
const JPG = bytes([0xff, 0xd8, 0xff, 0xe1, 0, 8], "mini", [0xff, 0xd9], [0xff, 0xda, 0, 2], "imagen", [0xff, 0xd9]);
const WEBP = bytes("RIFF", [12, 0, 0, 0], "WEBP", "datosdat");

test("un archivo está entero solo si llega a su marca de final", () => {
  for (const [type, b] of [["image/png", PNG], ["image/jpeg", JPG], ["image/webp", WEBP]]) {
    assert.deepEqual(imageFile(b), { type, whole: true }, type);
    assert.deepEqual(imageFile(b.slice(0, -8)), { type, whole: false }, `${type} cortado`);
  }
  assert.equal(imageFile(JPG.slice(0, 14)).whole, false, "el final de la miniatura no cuenta");
  assert.deepEqual(imageFile(bytes(JPG, "datos que agrega el celular")), { type: "image/jpeg", whole: true });
  for (const b of [bytes("GIF89a"), bytes([0, 0, 0, 24], "ftypheic"), new Uint8Array()]) assert.equal(imageFile(b), null);
});

// honest: getImageData dice la verdad (false = todo blanco; "lanza" = da error); soloSoft: el otro lienzo sí funciona.
let paints, tries, honest, memory, encodes, bitmap, soloSoft;
beforeEach(() => { paints = () => 1; tries = 0; honest = memory = encodes = true; soloSoft = false; bitmap = async () => ({ kind: "bitmap" }); });

globalThis.Image = class { naturalWidth = 200; naturalHeight = 400; set src(v) { if (v.startsWith("data:")) this.kind = "prueba"; queueMicrotask(() => this.onload()); } decode() { return Promise.resolve(); } };
globalThis.createImageBitmap = (f) => bitmap(f);
globalThis.FileReader = class { readAsDataURL(b) { b.arrayBuffer().then((a) => { this.result = `data:${b.type};base64,${Buffer.from(a).toString("base64")}`; this.onload(); }); } };
globalThis.document = { createElement: () => {
  let px = [], share = 0, w = 300, h = 150;
  const clear = () => { px = rows(h, w, [0, 0, 0], 0); };
  clear();
  let soft = false;
  const ctx = { fillStyle: "", globalCompositeOperation: "source-over",
    fillRect(x, y, fw, fh) {
      if (!memory && fw > 1) return;
      const color = this.fillStyle === "#fff" ? WHITE : [...Buffer.from(this.fillStyle.slice(1), "hex")];
      for (let k = y; k < y + fh; k++) for (let i = x; i < x + fw; i++) if (this.globalCompositeOperation === "source-over" || !px[k][i * 4 + 3]) px[k].set([...color, 255], i * 4);
    },
    drawImage(src) {
      tries++; share = paints(tries, src.kind ?? "img", soft);
      if (share === "blanca") { px = rows(h, w, WHITE); return; }
      if (share === "oscura") { px = rows(h, w, [12, 12, 14]); px.forEach((d, y) => { for (let i = 0; i < d.length; i += 4) d[i] += (i / 4 + y) % 5; }); return; }
      for (let y = 0; y < h * share; y++) { ink(px[y], 0, w, PURPLE); if (y % 20 < 8) ink(px[y], 20, 40, WHITE); }
    },
    getImageData(x, y, gw, gh) {
      const ok = honest === true || (soloSoft && soft);
      if (!ok && honest === "lanza") throw new RangeError("sin memoria");
      if (!ok) return { data: rows(1, gw * gh, WHITE)[0] };
      const out = new Uint8ClampedArray(gw * gh * 4);
      for (let k = 0; k < gh; k++) out.set(px[y + k].subarray(x * 4, (x + gw) * 4), k * gw * 4);
      return { data: out };
    } };
  return { getContext: (_, o) => { soft = !!o?.willReadFrequently; return ctx; }, get width() { return w; }, set width(v) { w = v; clear(); ctx.globalCompositeOperation = "source-over"; }, get height() { return h; }, set height(v) { h = v; clear(); },
    toDataURL: () => (encodes === "vacía" && !(soloSoft && soft && share) ? "data:image/jpeg;base64,dmFjaWE=" : encodes || (soloSoft && soft) ? `data:image/jpeg;base64,${Buffer.from(`dibujada ${share} fondo ${px[h - 1][3]}`).toString("base64")}` : "data:,") };
} };

const file = (b = PNG, type = "image/png", name = "captura.png") => new File([b], name, { type });
const text = async (f, o = { payment: true }) => Buffer.from((await prepareProof(f, o)).data, "base64").toString();
const why = (f, o = { payment: true }) => prepareProof(f, o).then(() => "aceptada", proofProblem);
const original = async (f, b) => { const p = await prepareProof(f, { payment: true }); assert.deepEqual(new Uint8Array(Buffer.from(p.data, "base64")), b); assert.equal(p.bytes, b.length); return p.preview.slice(0, p.preview.indexOf(";")); };

test("una captura normal se dibuja una sola vez, con el fondo blanco detrás", async () => {
  assert.equal(await text(file()), "dibujada 1 fondo 255"); assert.equal(tries, 1);
  paints = () => 0.9; assert.equal(await text(file()), "dibujada 0.9 fondo 255"); // falta un poco de abajo: se lee igual
});

test("si sale vacía o cortada se intenta otra vez, y luego de otra forma", async () => {
  paints = (n) => (n >= 2 ? 1 : 0); assert.match(await text(file()), /^dibujada 1/);
  tries = 0; paints = (_, kind) => (kind === "bitmap" ? 1 : 0.3); assert.match(await text(file()), /^dibujada 1/);
  tries = 0; paints = () => 0.5; assert.match(await text(file()), /^dibujada 0.5/); // archivo bueno con la parte de abajo transparente
});

test("archivo a medio guardar: no se acepta, se vea vacío o cortado, ni en Safari antiguo", async () => {
  const kept = globalThis.createImageBitmap;
  bitmap = async () => { throw new Error("InvalidStateError"); };
  try {
    for (const old of [false, true]) {
      if (old) delete globalThis.createImageBitmap;
      for (const share of [0, 0.3]) for (const b of [PNG, JPG, WEBP]) {
        paints = () => share;
        assert.equal(await why(file(b.slice(0, -8))), "blank", `${share} ${old}`);
      }
    }
  } finally { globalThis.createImageBitmap = kept; }
});

test("el archivo está bien y el que no puede es el celular: va la imagen original", async () => {
  paints = () => 0; bitmap = async () => { throw new Error("sin memoria"); };
  assert.equal(await original(file(), PNG), "data:image/png");
  assert.equal(await original(file(JPG, ""), JPG), "data:image/jpeg"); // sin tipo: se mira el contenido
  bitmap = async () => ({ kind: "bitmap" }); memory = false; assert.equal(await original(file(), PNG), "data:image/png"); // ni el lienzo
  memory = true; paints = () => 1; encodes = false; assert.equal(await original(file(), PNG), "data:image/png");
  encodes = true; honest = false; assert.equal(await original(file(), PNG), "data:image/png"); // protección contra el rastreo
  assert.equal(await why(file(PNG.slice(0, -8))), "blank");
  assert.equal(await why(file(bytes([0, 0, 0, 24], "ftypheic"), "image/heic")), "heic");
  assert.equal(await why(file(bytes("GIF89a"), "image/gif")), "unreadable");
  assert.equal(await why(file(new Uint8Array(3 * 1024 * 1024 + 1))), "too-big");
});

test("Android que dibuja todo en blanco: se usa el otro lienzo y, si tampoco, va la original (también en el chat)", async () => {
  bitmap = async () => ({ kind: "bitmap" });
  paints = (_n, _kind, soft) => (soft ? 1 : 0); assert.match(await text(file()), /^dibujada 1/);
  const heavy = bytes(PNG.slice(0, 8), new Array(5000).fill(65), PNG.slice(8)); // pesa mucho para ser de un solo color
  for (const o of [{ payment: true }, {}]) {
    const sent = async (f, b) => assert.deepEqual(new Uint8Array(Buffer.from((await prepareProof(f, o)).data, "base64")), b);
    paints = () => 0; await sent(file(), PNG);
    paints = () => "blanca"; await sent(file(heavy), heavy);
    paints = () => 1; encodes = "vacía"; await sent(file(), PNG); encodes = true;
  }
});

test("de un solo color de verdad (la imagen de prueba sí se dibuja): como pago no; en el chat sí («me sale la pantalla negra»)", async () => {
  paints = (_n, kind) => (kind === "prueba" ? 1 : "blanca");
  assert.equal(await why(file()), "blank"); assert.equal(await why(file(), {}), "aceptada");
  // Un formato que no se puede enviar tal cual: en el chat va lo que se dibujó.
  assert.match(await text(file(bytes([0, 0, 0, 24], "ftypheic"), "image/heic"), {}), /^dibujada blanca/);
});

test("foto oscura en un celular sano: en el chat se reduce como siempre, y como pago no vale por mucho que pese", async () => {
  paints = () => "oscura";
  const big = new Uint8Array(4 * 1024 * 1024); big.set(JPG);
  assert.match(await text(file(big, "image/jpeg"), {}), /^dibujada oscura/);
  assert.equal(await why(file(big, "image/jpeg")), "blank");
});

test("recibo muy liviano en un Android que lo dibuja todo blanco: va el original, también como pago", async () => {
  paints = () => "blanca"; // la imagen de prueba también sale blanca
  const light = bytes(PNG.slice(0, 8), new Array(900).fill(65), PNG.slice(8)); // 200×400 puntos: por peso podría ser una hoja en blanco
  for (const o of [{ payment: true }, {}]) assert.deepEqual(new Uint8Array(Buffer.from((await prepareProof(file(light), o)).data, "base64")), light);
});

test("captura de más de 3 MB en un celular que no guarda o no deja leer su lienzo: se usa el otro y no sale «muy pesada»", async () => {
  const big = new Uint8Array(4 * 1024 * 1024); big.set(PNG);
  soloSoft = true;
  for (const o of [{ payment: true }, {}]) {
    for (const bad of [false, "vacía"]) { encodes = bad; assert.match(await text(file(big), o), /^dibujada 1/, String(bad)); }
    encodes = true;
    for (const bad of [false, "lanza"]) { honest = bad; assert.match(await text(file(big), o), /^dibujada 1/, String(bad)); }
    honest = true;
  }
  soloSoft = false; honest = "lanza"; assert.equal(await original(file(), PNG), "data:image/png");
});
