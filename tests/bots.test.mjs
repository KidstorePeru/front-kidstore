// Los bots de Fortnite: la lista de la web y los textos que dicen «del … al …» tienen que coincidir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { FORTNITE_BOTS, suggestedBot } from "../src/data/fortniteBots.ts";

const BACK = "../../back-kidstore-main/src/";
const read = (files) => files.map((f) => new URL(f, import.meta.url)).filter((f) => existsSync(f)).map((f) => [f.pathname.split("/").pop(), readFileSync(f, "utf8")]);

test("están todos, sin repetir y los más nuevos primero; los textos nombran el primero y el último de verdad", () => {
  const sorted = [...FORTNITE_BOTS].sort();
  sorted.forEach((b, i) => assert.equal(b, `KIDSTORE${String(i + 1).padStart(4, "0")}`));
  assert.equal(new Set(FORTNITE_BOTS).size, 30);
  assert.deepEqual([FORTNITE_BOTS[0], FORTNITE_BOTS[9], FORTNITE_BOTS[10], FORTNITE_BOTS[29]], ["KIDSTORE0021", "KIDSTORE0030", "KIDSTORE0001", "KIDSTORE0020"]);
  for (const [name, text] of read(["../src/components/admin/AdminGuide.tsx", "../src/components/admin/quickReplies.ts", `${BACK}lib/chatAuto.js`, `${BACK}emails/templates.js`])) {
    assert.deepEqual([...new Set(text.match(/KIDSTORE\d{4}/g))].sort(), [sorted[0], sorted.at(-1)], name);
  }
});

test("a cada pedido se le propone siempre el mismo bot, y entre todos se reparten los nuevos", () => {
  const some = Array.from({ length: 200 }, (_, i) => suggestedBot(570189877 + i * 7));
  assert.deepEqual([...new Set(some)].sort(), FORTNITE_BOTS.slice(0, 10));
  assert.equal(suggestedBot(97623070), suggestedBot("97623070"));
  assert.ok(FORTNITE_BOTS.includes(suggestedBot("12345678901234567890")));
});

test("lo de no esperar otra vez las 48 h en kidstoreperu.net solo se dice de los bots que esa web también tiene", () => {
  const files = ["../src/lib/netInvite.ts", "../src/components/admin/quickReplies.ts", "../src/components/admin/AdminGuide.tsx", "../src/components/purchase/NetPromo.tsx", "../src/components/game/fortnite-shop/i18n.ts", "../src/components/checkout/HoursNote.tsx", `${BACK}lib/chatAuto.js`, `${BACK}emails/templates.js`];
  let said = 0;
  for (const [name, text] of read(files)) for (const line of text.split("\n")) {
    for (const m of line.matchAll(/no esperas las 48 h|wait (?:the )?48 h again|bots[^".?]{0,40}(?:hace|at least) 48 h|allí 48 h|gifts also need 48 h/gi)) {
      said++;
      assert.match(line.slice(Math.max(0, m.index - 110), m.index + m[0].length + 70), /0001 (?:al|to) 0020/, `${name}: ${m[0]}`);
    }
  }
  assert.ok(said >= 11, String(said));
});
