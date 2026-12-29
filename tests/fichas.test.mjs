// Fichas de compra: lo que se pega en los campos y lo que prometen las etiquetas. Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// «@/…» → src/ e importaciones sin extensión → .ts, como hace Next.
const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);
const { typed, isBlank, isPlayerId } = await import("../src/components/purchase/typed.ts");

test("lo pegado llega sin caracteres invisibles, pero no se toca el nombre del jugador", () => {
  assert.equal(typed("\u200B123\u2060456\uFEFF"), "123456");
  assert.equal(typed("\u202EnombreFalso\u202C"), "nombreFalso");
  assert.equal(typed("José Ñandú 99 😀"), "José Ñandú 99 😀");
  assert.equal(typed("KID\u3164PERU"), "KID\u3164PERU"); // ese relleno sí se usa en nombres de Fortnite
  for (const nada of ["", "   ", "\u200B", "\u3164\u3164", "\u00AD \u2060"]) assert.ok(isBlank(typed(nada)));
  assert.ok(!isBlank("Ana"));
});

test("un ID de jugador solo lleva números (con o sin espacios)", () => {
  for (const ok of ["12345", "123 456 789", " 583000111222 "]) assert.ok(isPlayerId(ok), ok);
  for (const no of ["", "1234", "NinjaPeru", "123-456", "12345a", "1".repeat(21), "😀😀😀😀😀"]) assert.ok(!isPlayerId(no), no);
});

test("«Oferta» lleva descuento de verdad y «Mejor valor» es lo más barato por unidad", async () => {
  // Juegos cuya cantidad ya es todo lo que se recibe (en los de HoYoverse el paquete grande trae además un bono del juego).
  const lists = {
    fortnite: "PAVOS", wildrift: "WILD_CORES", freefire: "DIAMANTES_FF", bloodstrike: "ORO", mobilelegends: "DIAMANTES_ML", stumbleguys: "GEMAS", leagueoflegends: "RP", brawlstars: "GEMAS_BRAWL",
    rocketleague: "CREDITOS", marvelrivals: "LATTICES", roblox: "VIA_CUENTA", tiktok: "MONEDAS",
  };
  for (const [file, name] of Object.entries(lists)) {
    const list = (await import(`../src/data/${file}.ts`))[name];
    assert.ok(list?.length > 1, file);
    const per = (p) => p.price / (p.units ? p.units + (p.bonus ?? 0) : Number(/[\d.,]+/.exec(p.amount ?? p.name)[0].replace(/[.,]/g, "")));
    const cheapest = Math.min(...list.map(per));
    for (const p of list) {
      if (p.badge === "Oferta") assert.ok(p.price <= p.priceOld * 0.95, `${p.slug}: «Oferta» sin descuento`);
      if (p.badge === "Mejor valor") assert.ok(per(p) <= cheapest + 1e-9, `${p.slug} no es lo más barato por unidad`);
    }
  }
});
