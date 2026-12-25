// Negrita y cursiva de los mensajes del chat (src/lib/chatFormat.ts). Los mismos casos en el back: tests/chatFormat.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadPage } from "./paginas.mjs";

const { chatTokens, plainChat, toggleMark } = await loadPage("lib/chatFormat.ts");
const show = (s, auto) => chatTokens(s, auto).map((x) => { const t = x.i ? `<i>${x.t}</i>` : x.t; return x.b ? `<b>${t}</b>` : t; }).join("");

test("formato: se escribe como en WhatsApp", () => {
  for (const [said, seen] of JSON.parse(readFileSync(new URL("./chatFormat.casos.json", import.meta.url), "utf8"))) assert.equal(show(said), seen, said);
});

test("automáticos: lo protegido por el servidor con «\\» sale tal cual; en los demás la barra es una barra", () => {
  assert.equal(show("A tu usuario *«\\*Ana\\*»* y \\_x_", true), "A tu usuario <b>«*Ana*»</b> y _x_");
  assert.equal(show("a\\\\ b", true), "a\\ b");
  assert.equal(plainChat("a \\_x_"), "a \\_x_");
});

test("Ctrl+B y Ctrl+I: ponen y quitan la marca en lo seleccionado", () => {
  const at = (s) => { const from = s.indexOf("["), t = s.replace("[", ""), to = t.indexOf("]"); return [t.replace("]", ""), from, to]; };
  const run = (s, m) => { const r = toggleMark(...at(s), m); return `${r.text.slice(0, r.from)}[${r.text.slice(r.from, r.to)}]${r.text.slice(r.to)}`; };
  assert.equal(run("hola [Ana] ya", "*"), "hola [*Ana*] ya");
  assert.equal(run("hola [*Ana*] ya", "*"), "hola [Ana] ya");
  assert.equal(run("hola *[Ana]* ya", "*"), "hola [Ana] ya");
  assert.equal(run("hola[ Ana ]ya", "_"), "hola [_Ana_] ya"); // los espacios quedan fuera: con ellos dentro no se vería
  assert.equal(run("[uno\n\ndos]", "*"), "[*uno*\n\n*dos*]");
  assert.equal(run("[*uno*\ndos]", "*"), "[*uno*\n*dos*]");
  assert.equal(run("hola []", "*"), "hola *[]*");
  for (const s of ["[uno\ndos]", "a [b c] d", "_x_ [b] *c*"]) assert.equal(run(run(s, "*"), "*"), s);
  // Con negrita ya puesta dentro: una sola marca, nunca «*Hola *48 h* ya*».
  assert.equal(run("[faltan *48 h* de amistad]", "*"), "[*faltan 48 h de amistad*]");
  assert.equal(run("[*¡Listo!* Revisa *tu cuenta*]", "*"), "[*¡Listo! Revisa tu cuenta*]");
  assert.equal(run("*el monto, [la fecha] y el número*", "*"), "*el monto,* [la fecha] *y el número*");
  assert.equal(run("hola [*Ana*] ya", "_"), "hola [*_Ana_*] ya");
  assert.equal(run("hola [*_Ana_*] ya", "*"), "hola [_Ana_] ya");
  // Un enlace y lo que va entre «» se marcan enteros.
  assert.equal(run("Toca «[Volver] a enviar» ya", "*"), "Toca [*«Volver a enviar»*] ya");
  assert.equal(run("mira https://www.[kidstoreperu].net/store", "*"), "mira [*https://www.kidstoreperu.net/store*]");
  // El signo o el emoji pegado a otro trozo con formato queda fuera de las marcas.
  assert.equal(run("[Dice *Pago confirmado*, gracias]", "_"), "[_Dice_ *_Pago confirmado_*, _gracias_]");
  assert.equal(run("[Hola *Ana*.]", "_"), "[_Hola_ *_Ana_*.]");
  assert.equal(run("[(*sí*) *Listo*🎉]", "_"), "[(*_sí_*) *_Listo_*🎉]");
  for (const t of ["[Dice *Pago confirmado*, gracias]", "[Hola *Ana*.]", "[(*sí*) *Listo*🎉]"]) assert.equal(run(run(t, "_"), "_"), t);
  assert.equal(run("[*Hola*, *Ana*]", "*"), "[Hola, Ana]");
  assert.equal(run("Listo[!]", "*"), "Listo[!]");
  // Lo que no se fuera a ver con formato se deja como está.
  for (const [s, m] of [["Mira [https://x.com/mi_pase]", "_"], ["tu usuario es [Ana_1]", "_"], ["[me]dia palabra", "*"], ["dos [*] tres", "*"]]) assert.equal(run(s, m), s);
});

test("Ctrl+B sin nada seleccionado: escribir en negrita y salir de ella", () => {
  const press = (s, m = "*") => { const at = s.indexOf("|"), r = toggleMark(s.replace("|", ""), at, at, m); assert.equal(r.from, r.to); return `${r.text.slice(0, r.from)}|${r.text.slice(r.from)}`; };
  assert.equal(press("hola |"), "hola *|*");
  assert.equal(press("hola *Ana|*"), "hola *Ana*|");
  assert.equal(press("hola *Ana |*"), "hola *Ana* |");
  assert.equal(press("uno\nhola *Ana |* ya"), "uno\nhola *Ana* | ya");
  assert.equal(press("hola *|*"), "hola |");
  assert.equal(press("hola *|*", "_"), "hola *_|_*");
  assert.equal(press("hola *_Ana|_*", "_"), "hola *_Ana_*|");
  assert.equal(press("hola| ya"), "hola| ya"); // pegado a una palabra no se vería
  assert.equal(press("|"), "*|*");
  assert.equal(press("hola *_Ana |_*"), "hola *_Ana_* |");
  assert.equal(press("hola *_Ana |_*", "_"), "hola *_Ana_* |");
  assert.equal(press("*¡Ya te vemos | en la lista!* 🤝"), "*¡Ya te vemos | en la lista!* 🤝"); // dentro de otra negrita, la rompería
  assert.equal(press("*¡Ya te vemos | en la lista!* 🤝", "_"), "*¡Ya te vemos | en la lista!* 🤝");
});

test("Ctrl+B y Ctrl+I: nunca cambian lo que dice el mensaje ni dejan signos a la vista", () => {
  const bits = ["Hola", "*48 h*", "_ya_", "*_las dos_*", "Ana_1", "«Volver a»", "https://x.com/a_b", "2*3", "👇", "(*sí*)", "\n", "¡Listo!", "  "];
  let seed = 7;
  const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let n = 0; n < 4000; n++) {
    const s = Array.from({ length: 1 + rnd(6) }, () => bits[rnd(bits.length)]).join(rnd(5) ? " " : "");
    const a = rnd(s.length + 1), b = a + rnd(s.length + 1 - a), m = rnd(2) ? "*" : "_";
    const r = toggleMark(s, a, b, m);
    if (a === b) { // lo que se escriba sale con formato y lo demás sigue igual
      if (r.text.length === s.length + 2) assert.equal(plainChat(`${r.text.slice(0, r.from)}Ω${r.text.slice(r.from)}`).replace("Ω", ""), plainChat(s), JSON.stringify([s, a, m]));
      else if (r.text.length === s.length) assert.ok(plainChat(r.text).length <= plainChat(s).length, JSON.stringify([s, a, m]));
      continue;
    }
    assert.equal(plainChat(r.text), plainChat(s), JSON.stringify([s, a, b, m, r.text]));
    assert.ok(r.from >= 0 && r.from <= r.to && r.to <= r.text.length);
  }
});

test("atajos: el nombre del cliente nunca se lee como formato", async () => {
  const { quickReplies } = await loadPage("components/admin/quickReplies.ts");
  const order = { customerName: "", items: [{ slug: "pavos-800", name: "800 V-Bucks", quantity: 1 }], total: 10, currency: "PEN", formData: {} };
  for (const status of ["verificar", "procesando", "entregado"]) {
    const texts = (customerName) => quickReplies({ ...order, customerName }, status).flatMap((g) => g.replies.map((r) => r.text));
    for (const odd of ["_Ana_ Pérez", "*Ana*", "A*na", "Ana*"]) assert.deepEqual(texts(odd), texts("Ana"), odd);
  }
});

test("atajos: todos se pueden poner enteros en negrita o cursiva, y volver", async () => {
  const { quickReplies } = await loadPage("components/admin/quickReplies.ts");
  const items = ["pavos-800", "grupo-1000-robux", "discord-nitro-boost-3-meses", "lattices-100", "club-turquia"].map((slug) => ({ slug, name: slug, quantity: 1 }));
  let n = 0;
  for (const status of ["verificar", "procesando", "entregado", "rechazado", "reembolsado"]) for (const item of items) {
    for (const { id, text } of quickReplies({ customerName: "Ana", items: [item], total: 10, currency: "PEN", formData: { epicUser: "AnaFN" } }, status).flatMap((g) => g.replies)) for (const m of ["*", "_"]) {
      if (m === "_" && /https?:\/\/\S*_/.test(text)) continue;
      const once = toggleMark(text, 0, text.length, m), back = toggleMark(once.text, once.from, once.to, m);
      assert.notEqual(once.text, text, `${id} ${m}`);
      assert.equal(plainChat(once.text), plainChat(text), id);
      assert.equal(plainChat(back.text), plainChat(text), id);
      assert.ok(!chatTokens(back.text).some((x) => (m === "*" ? x.b : x.i)) || back.text.length < once.text.length, id);
      n += 1;
    }
  }
  assert.ok(n > 100, String(n));
});
