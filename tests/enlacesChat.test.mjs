// Enlaces de los mensajes del equipo en el chat (cliente y panel): completos, limpios y para tocar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage } from "./paginas.mjs";

const { default: TeamText } = await loadPage("components/orders/chat/TeamText.tsx");
const html = (text, track = false, more = {}) => renderToStaticMarkup(createElement(TeamText, { text, track, ...more }));
const read = (h) => h.replace(/<wbr\/>/g, "").replace(/<\/span><span class="block/g, "\n\n<").replace(/<[^>]*>/g, "").replaceAll("\u00A0", " ");
const links = (h) => [...h.replaceAll("<wbr/>", "").matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], m[2]].map((x) => x.replaceAll("&amp;", "&")));

test("la invitación a kidstoreperu.net se ve completa y se puede tocar, también en los mensajes de antes", () => {
  const NET = "https://www.kidstoreperu.net/store";
  for (const said of [NET, "kidstoreperu.net/store", `${NET}?utm_source=chat`]) {
    const text = `Pídelo aquí 👇\n${said}\n\nSi no borras al bot`;
    assert.deepEqual(links(html(text, true)), [[`${NET}?utm_source=chat`, NET]], said);
    assert.deepEqual(links(html(text)), [[NET, NET]], said); // desde el panel no cuenta como visita del cliente
    assert.equal(read(html(text)), `Pídelo aquí 👇\n${NET}\n\nSi no borras al bot`);
    assert.equal(html(text).split('class="block').length, 3); // cada idea en su párrafo, sin una línea vacía en medio
  }
  assert.match(html("Pídelo en kidstoreperu.net/store. Gracias"), /<\/a><\/span>\. Gracias<\/span>$/); // el punto no es del enlace
});

test("otros enlaces van tal cual, y lo que solo se parece a nuestra web no se cambia", () => {
  for (const url of ["https://www.kidstoreperu.net/club#codigo=KS-AAAA-BBBB-CCCC", "https://discord.com/x?a=1&b=2", "https://www.kidstoreperu.net.otro.com/store", "https://malo.com/kidstoreperu.net/store"]) assert.deepEqual(links(html(url, true)), [[url, url]], url);
  assert.deepEqual(links(html("javascript:alert(1) <b>hola</b> kidstoreperu.net", true)), []);
  assert.doesNotMatch(html("<img src=x onerror=1> https://a.com/\"><script>"), /<img|<script/);
});

test("lo que escribe el cliente nunca se convierte en enlace", () => {
  const panel = readFileSync(new URL("../src/components/admin/chat/Bubbles.tsx", import.meta.url), "utf8");
  assert.match(panel, /\{mine && m\.clubCode \? <ClubCard [^]{0,90}: mine && !m\.activationLink \? <OurText /); // el código del Club, solo si es nuestro
  assert.match(panel, /\{mine \? m\.text : cleanText\(m\.text\)\}/);
  assert.match(panel, /mine \? <TeamText text=\{m\.text\} auto=\{!!m\.auto\} fmt=\{!!m\.fmt\} ownLinks /);
  assert.equal(panel.split("<TeamText").length, panel.split(/<TeamText[^>]* ownLinks /).length); // en el panel, solo enlaces nuestros
  const page = readFileSync(new URL("../src/components/orders/chat/Bubble.tsx", import.meta.url), "utf8");
  assert.match(page, /mine \? \(m\?\.text \?\? out\?\.text\) : teamText\(/);
  assert.match(page, /mine \? m\.text : teamText\(m\)/);
  assert.equal(page.split("teamText(").length, 3);
});

test("mensajes automáticos: un enlace que venga en los datos del cliente no se puede tocar", () => {
  const auto = { auto: true };
  for (const bad of ["https://malo.com/login", "https://www.kidstoreperu.net.malo.com/store", "https://www.kidstoreperu.net@malo.com/", "https://kidstoreperu.com.malo.com", "http://www.kidstoreperu.com/x"]) {
    const h = html(`✅ *¡Pago confirmado!* Aplicamos las mejoras a tu servidor (${bad}).`, false, auto);
    assert.deepEqual(links(h), [], bad);
    assert.ok(read(h).includes(`(${bad}).`), h);
  }
  assert.deepEqual(links(html("Aquí 👇\nhttps://www.kidstoreperu.net/club", true, auto)), [["https://www.kidstoreperu.net/club?utm_source=chat", "https://www.kidstoreperu.net/club"]]);
  assert.deepEqual(links(html("mira https://malo.com", false, { ownLinks: true })), []);
});

test("negrita y cursiva: con enlaces dentro, en párrafos y plegado", () => {
  const h = html("*¡Listo!* Ya\n_ojo_\n\n*Entra a https://www.kidstoreperu.net/store*");
  assert.equal(read(h), "¡Listo! Ya\nojo\n\nEntra a https://www.kidstoreperu.net/store");
  assert.match(h, /<strong class="font-bold">¡Listo!<\/strong>.*<em>ojo<\/em>.*<strong class="font-bold">Entra a <span><a /s);
  const flat = html("*a*\n\nhttps://www.kidstoreperu.net/store", false, { flat: true });
  assert.equal(flat.replace(/<[^>]*>/g, ""), "a\nhttps://www.kidstoreperu.net/store");
  assert.doesNotMatch(flat, /<a |block/); // plegado no hay nada que tocar
  assert.match(html("la captura 📸 y más 👇\n🎁 x"), /la captura\u00A0📸 y más\u00A0👇\n🎁 x/); // el emoji no queda solo en otra línea
});

test("un mensaje de antes se ve tal cual: su usuario no pierde los guiones; los enlaces y los párrafos, igual que ahora", () => {
  const h = html("Epic ID: _Ana_ \\_x\n\n*a* https://www.kidstoreperu.net/store", false, { auto: true, fmt: false });
  assert.equal(read(h), "Epic ID: _Ana_ \\_x\n\n*a* https://www.kidstoreperu.net/store");
  assert.equal(links(h).length, 1);
  assert.match(html("*_ya_*"), /<strong class="font-bold"><em>ya<\/em><\/strong>/);
});
