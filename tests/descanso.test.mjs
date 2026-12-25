// Días sin atención (BREAKS): horario, frases, semáforo del panel y anuncio de toda la web. El back dice lo mismo (lib/hours.js).
// Ejecutar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("@/")) s = ${JSON.stringify(SRC)} + s.slice(2);
      if ((s.startsWith(".") || s.startsWith("file:")) && !/\\.[a-z]+$/i.test(s)) { try { return await next(s + ".ts", c); } catch {} }
      return next(s, c);
    }`),
);
const { BREAKS, breakAt, closedMoment, dateLabel, funnyLine, isOpenAt, nextOpening, openingLabel } = await import("../src/lib/serviceHours.ts");
const { breakBootScript, nextBreak } = await import("../src/lib/breakBoot.ts");
const { openMinutes, waitLevel } = await import("../src/components/admin/panel/waiting.ts");
const lima = (s) => Date.parse(`${s}-05:00`), says = (s, EN = false) => openingLabel(nextOpening(lima(s)), EN);

test("descanso: cerrado de principio a fin y abierto al terminar", () => {
  for (const [at, open] of [["2026-12-24T21:59:00", true], ["2026-12-24T22:00:00", false], ["2026-12-25T09:00:00", false], ["2026-12-25T18:00:00", false],
    ["2026-12-26T13:59:00", false], ["2026-12-26T14:00:00", true], ["2026-12-27T13:00:00", false], ["2026-12-28T09:00:00", true]]) assert.equal(isOpenAt(lima(at)), open, at);
  assert.equal(says("2026-12-24T23:43:00"), "el sábado a las 2:00 p. m.");
  assert.equal(says("2026-12-25T00:10:00"), "mañana a las 2:00 p. m.");
  assert.equal(says("2026-12-25T10:00:00"), "mañana a las 2:00 p. m.");
  assert.equal(says("2026-12-26T01:00:00"), "hoy a las 2:00 p. m.");
  assert.equal(says("2026-12-24T23:43:00", true), "on Saturday at 2:00 PM");
  // Fuera del descanso, lo de siempre.
  assert.equal(says("2026-12-26T23:30:00"), "mañana a las 2:00 p. m.");
  assert.equal(says("2026-12-27T23:30:00"), "mañana a las 9:00 a. m.");
  assert.equal(says("2026-12-28T03:00:00"), "hoy a las 9:00 a. m.");
  assert.equal(says("2026-12-23T12:00:00"), "mañana a las 9:00 a. m.");
});

test("descanso: la fecha entera y frases que no prometen que alguien quizás atienda", () => {
  const [b] = BREAKS, plain = (s) => s.replaceAll("\u00A0", " ");
  assert.equal(plain(dateLabel(b.from, false)), "jueves 24 de diciembre a las 10:00 p. m.");
  assert.equal(plain(dateLabel(b.to, false)), "sábado 26 de diciembre a las 2:00 p. m.");
  assert.equal(plain(dateLabel(b.to, true)), "Saturday, December 26 at 2:00 PM");
  for (const at of ["2026-12-24T23:43:00", "2026-12-25T05:00:00", "2026-12-25T15:00:00", "2026-12-26T10:00:00"]) {
    assert.equal(closedMoment(lima(at)), "rest");
    for (let i = 0; i < 40; i++) for (const EN of [true, false]) assert.doesNotMatch(funnyLine("rest", EN, i), /quiz[aá]s|suerte|si el admin|sigue|lucky|might|still|log/i);
  }
});

test("descanso: en el panel esos días no cuentan como demora", () => {
  assert.equal(openMinutes(lima("2026-12-24T21:50:00"), lima("2026-12-26T14:05:00")), 15);
  assert.equal(openMinutes(lima("2026-12-25T10:00:00"), lima("2026-12-26T14:00:00")), 0);
  assert.equal(waitLevel(lima("2026-12-25T10:00:00"), lima("2026-12-26T14:10:00")), "calm");
  assert.equal(waitLevel(lima("2026-12-25T10:00:00"), lima("2026-12-26T14:31:00")), "red");
  assert.equal(openMinutes(lima("2026-12-22T22:50:00"), lima("2026-12-23T09:05:00")), 15, "un día normal, igual que antes");
});

test("descanso: el anuncio aparece al cargar solo en esos días y luego deja de ir en la página", () => {
  const b = BREAKS[BREAKS.length - 1], now = Date.now;
  const shows = (at) => {
    let on = false;
    Date.now = () => lima(at);
    try { new Function("document", breakBootScript(b))({ documentElement: { setAttribute: (k) => { on = k === "data-break"; } } }); } finally { Date.now = now; }
    return on;
  };
  assert.deepEqual(["2026-12-24T21:59:59", "2026-12-24T22:00:00", "2026-12-26T13:59:59", "2026-12-26T14:00:00"].map(shows), [false, true, true, false]);
  assert.equal(nextBreak(b.to - 1), b);
  assert.equal(nextBreak(b.to), null);
  assert.equal(breakAt(b.to), null);
});

const BACK = new URL("../../back-kidstore-main/src/lib/hours.js", import.meta.url);
test("descanso: el servidor tiene las mismas fechas y dice lo mismo", { skip: !existsSync(BACK) }, async () => {
  const back = await import(BACK.href);
  assert.deepEqual(back.BREAKS, BREAKS);
  for (let at = lima("2026-12-20T00:00:00"); at < lima("2026-12-31T00:00:00"); at += 30 * 60_000) {
    assert.equal(back.isOpenNow(new Date(at)), isOpenAt(at));
    for (const lang of ["ES", "EN"]) assert.equal(back.nextOpeningLabel(lang, new Date(at)), openingLabel(nextOpening(at), lang === "EN"), new Date(at).toISOString());
  }
});
