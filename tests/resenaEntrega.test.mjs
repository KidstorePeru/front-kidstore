// La reseña se pide al entregar: estrellas de una vez, frases para tocar, dos botones claros y ayuda si salió mal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage } from "./paginas.mjs";

const { default: DeliveredStep } = await loadPage("components/orders/DeliveredStep.tsx");
const { reviewComment, reviewWords, REVIEW_MAX_TEXT } = await loadPage("lib/reviewWords.ts");
const { orderNotes } = await loadPage("components/admin/chat/notes.tsx");
const no = () => {};
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const OPEN = { closed: null, state: "auto", problem: false };
const step = ({ EN = false, stars = 0, later = false, pass = null, club = null, ...chat } = {}) => renderToStaticMarkup(createElement(DeliveredStep, {
  EN, pass, club, base: "/x", token: "t", later, onLater: no, stars, onStars: no, onSent: no, onProblem: no, problemBusy: false, problemError: "", helpHref: "https://wa.me/x",
  chat: { info: OPEN, received: false, review: null, canReopen: false, deliveryShot: 9, reviewName: "Ana P.", deliveredAt: new Date().toISOString(), activationLink: null, activationAt: "", clubCodes: [], patch: no, ...chat },
}));

test("recién entregado: las estrellas salen de una vez, con el problema y «sin reseña» a la mano", () => {
  const h = step();
  assert.equal((h.match(/role="radio"/g) ?? []).length, 5);
  assert.equal(text(h), "Te toca a ti ¡Pedido entregado! ¿Qué tal te fue? Revisa tu cuenta y toca las estrellas. Tengo un problema Lo recibí, sin reseña Al confirmar, este chat se cierra.");
  assert.match(text(step({ EN: true })), /Order delivered! How did it go\?.*I have a problem I got it, no review/);
  assert.match(text(step({ pass: "only" })), /se acreditan en unos 5 días\. Si ya los ves ahí, toca las estrellas/);
  assert.match(text(step({ activationLink: "https://x.test/1", activationAt: new Date().toISOString() })), /Activar mi Nitro Cuando ya esté activo, toca las estrellas:.*Ya lo activé, sin reseña/);
});

test("con las estrellas puestas: frases, y se dice cómo se verá antes de publicarla", () => {
  const h = step({ stars: 5 });
  assert.match(text(h), /¿Qué te gustó\? Rápido Confiable Buena atención Fácil de comprar Volveré a comprar.*Se verá en nuestra web como «Ana P\.» , con la captura\. Al enviarla, este chat se cierra\. Publicar mi reseña Enviar solo a KidStore Lo recibí, sin reseña Tengo un problema$/);
  assert.doesNotMatch(h, /aria-pressed="true"/); // ninguna frase viene marcada
  assert.doesNotMatch(text(h), /¿Algo salió mal\?/);
  assert.doesNotMatch(text(step({ stars: 5, deliveryShot: null })), /captura/);
});

test("con 1 o 2 estrellas se ofrece ayuda primero y se puede publicar igual; el chat no se cierra", () => {
  const t = text(step({ stars: 1 }));
  assert.match(t, /¿Algo salió mal\? Cuéntanos y lo resolvemos\. Pedir ayuda por el chat ¿Qué falló\? Demoró mucho .*Publicar mi reseña Enviar solo a KidStore Lo recibí, sin reseña$/);
  assert.doesNotMatch(t, /este chat se cierra/);
  // Si ya no se puede reabrir desde aquí, por WhatsApp.
  assert.match(text(step({ stars: 2, info: { ...OPEN, closed: "received" }, received: true })), /Pedir ayuda por WhatsApp/);
  assert.match(text(step({ stars: 2, info: { ...OPEN, closed: "received" }, received: true, canReopen: true })), /Pedir ayuda por el chat/);
  // Ya enviada: no se da por recibido; se le pregunta.
  const sent = text(step({ review: { rating: 1, comment: "", consent: true, status: "approved", withImage: false } }));
  assert.match(sent, /¿Ya lo recibiste\? Tu reseña: .*Sí, ya lo recibí Tengo un problema$/);
  // …y si aún tiene algo que activar, no se le quita de la vista.
  const bad = { rating: 2, comment: "", consent: true, status: "approved", withImage: false };
  assert.match(text(step({ review: bad, club: "only", clubCodes: ["KS-AAAA-BBBB-CCCC"] })), /KS-AAAA-BBBB-CCCC .*Sí, ya está activo Tengo un problema$/);
  assert.match(text(step({ review: bad, activationLink: "https://x.test/1", activationAt: new Date().toISOString() })), /Activar mi Nitro Sí, ya lo activé/);
  assert.match(text(step({ review: bad, pass: "only" })), /¿Ya ves tus Robux pendientes\?.*unos 5 días\. .*Sí, ya los veo/);
  // El chat se cerró a las 48 h sin confirmar: aún puede avisar.
  assert.match(text(step({ review: bad, info: { ...OPEN, closed: "timeout" } })), /¡Gracias por tu reseña!.*¿Algo salió mal\? Reabrir el chat$/);
});

test("ya recibido: pide la reseña, respeta «Ahora no» y agradece al final", () => {
  const got = { info: { ...OPEN, closed: "received" }, received: true };
  assert.match(text(step(got)), /¿Qué tal tu compra\?.*Ahora no$/);
  assert.match(text(step({ ...got, stars: 5 })), /Enviar solo a KidStore Ahora no$/); // con las estrellas puestas también puede no enviarla
  // El equipo reabrió el chat después de «lo recibí»: enviar la reseña no lo cierra.
  assert.doesNotMatch(text(step({ received: true, info: { ...OPEN, state: "open" }, stars: 5 })), /este chat se cierra/);
  assert.match(text(step({ ...got, later: true })), /¡Que lo disfrutes! Dejar una reseña$/);
  assert.match(text(step({ ...got, review: { rating: 5, comment: "", consent: true, status: "approved", withImage: false } })), /¡Gracias por tu reseña! Ya está publicada en nuestra web\.$/);
  assert.match(text(step({ ...got, review: { rating: 5, comment: "", consent: false, status: "private", withImage: false } })), /Solo la verá nuestro equipo\.$/);
});

test("las frases que toca forman una oración, y siempre caben con lo que escriba", () => {
  assert.equal(reviewComment(["Rápido", "Confiable", "Volveré a comprar"], " me encantó ", false), "Rápido, confiable y volveré a comprar. me encantó");
  assert.equal(reviewComment(["Demoró mucho"], "", false), "Demoró mucho.");
  assert.equal(reviewComment(["Fast", "I'd buy again"], "", true), "Fast and I'd buy again.");
  assert.equal(reviewComment([], "  ", false), "");
  for (const EN of [false, true]) for (const n of [1, 2, 3, 4, 5]) assert.ok(reviewComment(reviewWords(n, EN), "x".repeat(REVIEW_MAX_TEXT), EN).length <= 500, `${n} ${EN}`);
});

test("panel: el chat dice si el recordatorio ya salió, cuándo sale o que no quiso", () => {
  const note = (after, reviewAsk, chat = OPEN) => orderNotes({ items: [{ slug: "pavos-800" }] }, "entregado", { club: null, chat, after: { received: false, review: null, deliveryShot: null, ...after }, reviewAsk }, false).find((n) => n.id === "review").text;
  assert.match(note({}, { at: "2026-12-29T20:00:00Z", sent: null }), /^Esperando que el cliente confirme que lo recibió · se la recordaremos el 29 dic/);
  assert.match(note({ received: true }, { at: null, sent: "2026-12-29T20:00:00Z" }), /aún sin reseña · se la recordamos el 29 dic/);
  assert.equal(note({ received: true, noReview: true }, { at: null, sent: null }), "El cliente confirmó que lo recibió · no quiso dejar reseña");
  assert.doesNotMatch(note({}, { at: "2026-12-29T20:00:00Z", sent: null }, { ...OPEN, state: "open", problem: true }), /recordaremos/);
  assert.equal(note({}, undefined), "Esperando que el cliente confirme que lo recibió"); // un servidor anterior no lo manda
});
