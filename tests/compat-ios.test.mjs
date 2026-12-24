// iPhone con iOS 15.4 a 16.3 (ver «browserslist» en package.json): Next adapta la sintaxis, pero no las expresiones
// regulares con (?<= / (?<! ni las funciones que ese Safari no trae. Una sola de esas rompe la página entera o la petición.
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) {
        for (const x of [".ts", "/index.ts"]) { try { return await next(s + x, c); } catch {} }
      }
      return next(s, c);
    }`),
);
const read = (p) => readFileSync(new URL(p, SRC), "utf8");

// Esto corre en el servidor (Node), no en el teléfono.
const SERVER = /^(app\/api\/|app\/sitemap\.ts$|proxy\.ts$|lib\/(backend|reviewsServer|usdRate)\.ts$|components\/game\/fortnite-shop\/initialShop\.ts$)/;
const files = readdirSync(new URL(SRC), { recursive: true }).map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => /\.tsx?$/.test(f) && !SERVER.test(f));

test("nada que rompa la web en un iPhone con iOS 15.4", () => {
  assert.ok(files.length > 150);
  const bad = [
    [/\(\?<[=!]/, "expresión regular con (?<= o (?<! (iOS 16.4)"],
    [/AbortSignal\.(timeout|any)\(/, "AbortSignal.timeout/any (iOS 16 y 17.4): usa lib/timeoutSignal"],
    [/\.(toSorted|toReversed|toSpliced|isWellFormed)\(|\b(Object|Map)\.groupBy\(|Promise\.withResolvers|Array\.fromAsync/, "función de iOS 16 o posterior"],
    [/^\s*static \{/m, "bloque static {} (iOS 16.4)"],
  ];
  const found = files.flatMap((f) => { const s = read(f); return bad.filter(([re]) => re.test(s)).map(([, why]) => `${f}: ${why}`); });
  assert.deepEqual(found, []);
  assert.match(JSON.parse(readFileSync(new URL("../package.json", SRC), "utf8")).browserslist.join(), /ios_saf 15\.4/);
});

test("preguntas frecuentes: la etiqueta en negrita es la misma que con (?<!Honkai)", async () => {
  const { faqList } = await import("../src/app/faq/questions.ts");
  const { games } = await import("../src/data/index.ts");
  const now = new RegExp(/const label = \/(.+)\/\.exec\(l\)/.exec(read("app/faq/page.tsx"))[1]);
  const before = /^.{2,90}?(?<!Honkai):(?= )/;
  const slugs = games.map((g) => g.slug);
  const lines = [true, false].flatMap((en) => faqList(en, slugs)).flatMap((f) => f.a.split("\n")).map((l) => l.replace(/^(• |\d+\. )/, ""));
  lines.push("Honkai: Star Rail", "Honkai: Star Rail: con tu UID", "Genshin y Honkai: Star Rail: tu UID", "Honkai Impact: algo", "Yape: 9", "a: b", "ab: c", "sin nada", "hora 10:30 y más: sí");
  assert.ok(lines.length > 60 && lines.filter((l) => before.test(l)).length > 8);
  for (const l of lines) assert.equal(now.exec(l)?.[0], before.exec(l)?.[0], l);
});

test("chat del panel: las frases se separan igual que con (?<=[.!?\\n])", () => {
  const now = new RegExp(/s\.match\(\/(.+?)\/g\)/.exec(read("components/admin/chat/claims.ts"))[1], "g");
  const pieces = ["pago verificado", ".", "!", "?", "\n", "¿", " ", "orden 12", "...", "?!", "\r\n", "yape"];
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647);
  for (let i = 0; i < 2000; i++) {
    const s = Array.from({ length: next() % 9 }, () => pieces[next() % pieces.length]).join("");
    assert.deepEqual(s.match(now) ?? [], s.split(/(?<=[.!?\n])/).filter(Boolean), JSON.stringify(s));
  }
});

test("timeoutSignal corta la petición a su hora, y no antes", async () => {
  const { timeoutSignal } = await import("../src/lib/timeoutSignal.ts");
  const signal = timeoutSignal(60), t = performance.now();
  assert.equal(signal.aborted, false);
  await new Promise((r) => signal.addEventListener("abort", r, { once: true }));
  assert.ok(performance.now() - t > 45);
  await assert.rejects(fetch("http://localhost:9/", { signal }), { name: "AbortError" });
});
