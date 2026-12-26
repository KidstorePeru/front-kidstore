// Fondos de sección de la tienda de Fortnite (sectionMeta.ts): la tienda vestida de Navidad y la rotación de siempre.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { register } from "node:module";

// Fuera de Next: «@/…» es src/, los .ts van sin extensión y cada imagen es { src: su archivo }.
const SRC = new URL("../src/", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(s, c, next) {
    if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + encodeURI(s.slice(2));
    return next(/^(\\.|file:)/.test(s) && !/\\.(m?js|tsx?|jpe?g|png|webp)$/i.test(s) ? s + ".ts" : s, c);
  }
  export async function load(url, c, next) {
    return /\\.(jpe?g|png|webp)$/i.test(url) ? { format: "module", source: "export default " + JSON.stringify({ src: decodeURI(url.split("/").pop()) }), shortCircuit: true } : next(url, c);
  }`));
const { inTakeover, sectionBackground } = await import("../src/components/game/fortnite-shop/sectionMeta.ts");
const { LOCAL_BACKGROUNDS } = await import("../src/components/game/fortnite-shop/sectionBackgrounds.generated.ts");
const { SECTION_PINS, TAKEOVER } = await import("../src/components/game/fortnite-shop/sectionPins.ts");

const DAY = Math.floor(Date.parse("2026-12-26") / 86_400_000), DIR = new URL("../src/assets/secciones/", import.meta.url);
const of = (file) => LOCAL_BACKGROUNDS.find((x) => x.file === file)?.image.src;
const bg = (id, name, o = {}) => { const b = sectionBackground(id, [name], o.day ?? DAY, o.dressed ?? true); return typeof b === "string" ? b : b.src; };
const DRESS = of(TAKEOVER.file);

test("los archivos de las excepciones existen, y las copias se descargan una sola vez", () => {
  const hash = (f) => createHash("sha1").update(readFileSync(new URL(encodeURIComponent(f), DIR))).digest("hex");
  for (const f of [TAKEOVER.file, TAKEOVER.best, ...Object.keys(SECTION_PINS)]) assert.ok(of(f), f);
  const files = readdirSync(DIR).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f)), srcs = new Map();
  assert.equal(LOCAL_BACKGROUNDS.length, files.length);
  for (const f of files) { const h = hash(f); assert.equal(srcs.get(h) ?? of(f), of(f), f); srcs.set(h, of(f)); }
  assert.equal(new Set(srcs.values()).size, srcs.size, "imágenes distintas no se confunden");
});

test("vestida de Navidad: las secciones marcadas usan solo ese fondo, cualquier día", () => {
  for (const [id, name] of [["WF122626Xmas", "Festival de invierno "], ["MarvelRF122626Xmas", "Marvel"], ["BR1226261XmasTakeover", "Look del día"], ["dune3XmasTakeover", "Dune: Parte tres"], ["cars121826XmasTakeover", "CARS "], ["VV122626XmasTakeover", "Gestos emblemáticos"]])
    for (let d = 0; d < 7; d++) assert.equal(bg(id, name, { day: DAY + d }), DRESS, `${name} +${d}`);
  assert.equal(bg("MrBeastXmasTakeover", "MrBeast"), DRESS, "una que llega después y tenía otro fondo");
  assert.equal(bg("NuncaVistaXmasTakeover", "Sección nunca vista"), DRESS, "una sin imagen propia");
  assert.equal(bg("KPop1XmasTakeover", "KPop Demon Hunters"), DRESS, "en inglés no hace falta el nombre");
  assert.equal(bg("DCsweater122626OG", "DC Titans"), "DC Titans.jpg", "sin la marca, el suyo");
  for (let d = 0; d < 3; d++) assert.equal(bg("bestsellers", "Lo más vendido de hoy", { day: DAY + d }), TAKEOVER.best);
  assert.ok(inTakeover(["DCsweater122626OG", "WF122626Xmas"])); assert.ok(!inTakeover(["DCsweater122626OG", "bestsellers"]));
});

test("cuando Fortnite quita la marca vuelven los de siempre, sin los de Navidad", () => {
  const seen = (id, name) => new Set(Array.from({ length: 12 }, (_, d) => bg(id, name, { day: DAY + d, dressed: false })));
  const marvel = seen("Marvel0127", "Marvel"), look = seen("BR0127", "Look del día");
  assert.deepEqual([...marvel].sort(), ["Marvel 2.jpg", "Marvel 3.webp", "Marvel 4.jpg", "Marvel.webp"]); assert.equal(look.size, 5);
  assert.deepEqual([...seen("bestsellers", "Lo más vendido de hoy")], ["LO MAS VENDIDO DE HOY.jpg"]);
  assert.deepEqual([...seen("cars0127", "CARS")], ["CARS.webp"]);
  assert.match([...seen("angry0127", "Angry Birds")][0], /^https:/, "solo tenía el de Navidad: el de la tienda");
});
