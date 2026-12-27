// Los bots de Fortnite: la lista de la web y los textos que dicen «del … al …» tienen que coincidir.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { FORTNITE_BOTS } from "../src/data/fortniteBots.ts";

test("los bots van seguidos, y todos los textos nombran el primero y el último de verdad", () => {
  const first = "KIDSTORE0001", last = FORTNITE_BOTS.at(-1);
  assert.equal(FORTNITE_BOTS[0], first); assert.equal(new Set(FORTNITE_BOTS).size, FORTNITE_BOTS.length);
  FORTNITE_BOTS.forEach((b, i) => assert.match(b, new RegExp(`^KIDSTORE0*${i + 1}$`)));
  const files = ["../src/components/admin/AdminGuide.tsx", "../src/components/admin/quickReplies.ts", "../../back-kidstore-main/src/lib/chatAuto.js", "../../back-kidstore-main/src/emails/templates.js"].map((f) => new URL(f, import.meta.url)).filter((f) => existsSync(f));
  for (const f of files) {
    const named = new Set(readFileSync(f, "utf8").match(/KIDSTORE\d{4}/g));
    assert.deepEqual([...named].sort(), [first, last], f.pathname.split("/").pop());
  }
});
