// Enlaces de los mensajes del equipo en el chat (cliente y panel): completos, limpios y para tocar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage } from "./paginas.mjs";

const { default: TeamText } = await loadPage("components/orders/chat/TeamText.tsx");
const html = (text, track = false) => renderToStaticMarkup(createElement(TeamText, { text, track }));
const links = (h) => [...h.replaceAll("<wbr/>", "").matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], m[2]].map((x) => x.replaceAll("&amp;", "&")));

test("la invitación a kidstoreperu.net se ve completa y se puede tocar, también en los mensajes de antes", () => {
  const NET = "https://www.kidstoreperu.net/store";
  for (const said of [NET, "kidstoreperu.net/store", `${NET}?utm_source=chat`]) {
    const text = `Pídelo aquí 👇\n${said}\n\nSi no borras al bot`;
    assert.deepEqual(links(html(text, true)), [[`${NET}?utm_source=chat`, NET]], said);
    assert.deepEqual(links(html(text)), [[NET, NET]], said); // desde el panel no cuenta como visita del cliente
    assert.match(html(text), /^Pídelo aquí 👇\n<span>.*<\/span>\n\nSi no borras al bot$/s);
  }
  assert.match(html("Pídelo en kidstoreperu.net/store. Gracias"), /<\/a><\/span>\. Gracias$/); // el punto no es del enlace
});

test("otros enlaces van tal cual, y lo que solo se parece a nuestra web no se cambia", () => {
  for (const url of ["https://www.kidstoreperu.net/club#codigo=KS-AAAA-BBBB-CCCC", "https://discord.com/x?a=1&b=2", "https://www.kidstoreperu.net.otro.com/store", "https://malo.com/kidstoreperu.net/store"]) assert.deepEqual(links(html(url, true)), [[url, url]], url);
  assert.deepEqual(links(html("javascript:alert(1) <b>hola</b> kidstoreperu.net", true)), []);
  assert.doesNotMatch(html("<img src=x onerror=1> https://a.com/\"><script>"), /<img|<script/);
});

test("lo que escribe el cliente nunca se convierte en enlace", () => {
  const panel = readFileSync(new URL("../src/components/admin/chat/Bubbles.tsx", import.meta.url), "utf8");
  assert.match(panel, /links=\{mine && !m\.clubCode && !m\.activationLink \? linkClass : undefined\}/);
  assert.match(panel, /mine \? <TeamText text=\{m\.text\} linkClass=\{linkClass\} \/> : cleanText\(m\.text\)/);
  assert.equal(panel.split("<TeamText").length, 3);
  const page = readFileSync(new URL("../src/components/orders/chat/Bubble.tsx", import.meta.url), "utf8");
  assert.match(page, /mine \? \(m\?\.text \?\? out\?\.text\) : teamText\(/);
  assert.match(page, /mine \? m\.text : teamText\(m\.text\)/);
  assert.equal(page.split("teamText(").length, 3);
});
