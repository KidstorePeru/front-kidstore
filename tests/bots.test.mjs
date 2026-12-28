// Los bots de Fortnite: un solo número en la web y otro en el servidor; ningún texto lleva escrito cuántos hay.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BOT_COUNT, ENOUGH_BOTS, FIRST_BOT, FORTNITE_BOTS, LAST_BOT, suggestedBot } from "../src/data/fortniteBots.ts";

const BACK = new URL("../../back-kidstore-main/src/", import.meta.url);
const read = (files) => files.map((f) => new URL(f, import.meta.url)).filter((f) => existsSync(f)).map((f) => [f.pathname.split("/").pop(), readFileSync(f, "utf8")]);

test("están todos, sin repetir y los diez últimos primero; el servidor nombra el mismo último bot", async () => {
  const sorted = [...FORTNITE_BOTS].sort(), n = sorted.length;
  sorted.forEach((b, i) => assert.equal(b, `KIDSTORE${String(i + 1).padStart(4, "0")}`));
  assert.equal(new Set(FORTNITE_BOTS).size, 30);
  assert.deepEqual([FIRST_BOT, LAST_BOT], [sorted[0], sorted[n - 1]]);
  assert.deepEqual(FORTNITE_BOTS, [...sorted.slice(n - 10), ...sorted.slice(0, n - 10)]);
  if (existsSync(BACK)) {
    const back = await import(new URL("lib/bots.js", BACK).href);
    assert.deepEqual([back.BOTS, back.FIRST_BOT, back.LAST_BOT, back.ENOUGH_BOTS], [n, FIRST_BOT, LAST_BOT, ENOUGH_BOTS]); assert.equal(BOT_COUNT, n);
  }
});

test("a cada pedido se le propone siempre el mismo bot, y entre todos se reparten los nuevos", () => {
  const some = Array.from({ length: 200 }, (_, i) => suggestedBot(570189877 + i * 7));
  assert.deepEqual([...new Set(some)].sort(), FORTNITE_BOTS.slice(0, 10));
  assert.equal(suggestedBot(97623070), suggestedBot("97623070"));
  assert.ok(FORTNITE_BOTS.includes(suggestedBot("12345678901234567890")));
});

test("ningún texto lleva el rango escrito a mano: al agregar bots se quedaría viejo", () => {
  const files = ["src/lib/netInvite.ts", "src/components/admin/quickReplies.ts", "src/components/admin/AdminGuide.tsx", "src/components/purchase/NetPromo.tsx", "src/components/game/fortnite-shop/i18n.ts", "src/components/checkout/HoursNote.tsx"].map((f) => `../${f}`)
    .concat(["lib/chatAuto.js", "emails/templates.js"].map((f) => new URL(f, BACK).href));
  for (const [name, text] of read(files)) assert.doesNotMatch(text, /KIDSTORE\d{4}|\b00\d\d (?:al|to|y|and) (?:el )?(?:KIDSTORE)?00\d\d\b/i, name);
});
