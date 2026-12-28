// Código del Club de Fortnite: la misma tarjeta en el chat del cliente y en el del panel, y el pedido entregado al enviarlo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage } from "./paginas.mjs";

const { ClubCard } = await loadPage("components/orders/chat/CodeCards.tsx");
const { Messages } = await loadPage("components/admin/chat/Bubbles.tsx");
const { default: Bubble } = await loadPage("components/orders/chat/Bubble.tsx");
const { default: ClubStep } = await loadPage("components/orders/ClubStep.tsx");
const { default: DeliveredStep } = await loadPage("components/orders/DeliveredStep.tsx");
const { clubPlan, lastCodes } = await loadPage("lib/club.ts");
const { customerReplies } = await loadPage("components/orders/chat/quickReplies.ts");
const CODE = "KS-AAAA-BBBB-CCCC", URL_ = `https://www.kidstoreperu.net/club#codigo=${CODE}`;
const html = (el, props) => renderToStaticMarkup(createElement(el, props));
const no = () => {};
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

test("la tarjeta lleva el código, los dos botones, el enlace para tocar y el aviso", () => {
  for (const [EN, title, copy, redeem, note] of [[false, "Tu código del Club de Fortnite", "Copiar código", "Canjear mi código", "Vale hasta que se active. No lo compartas."],
    [true, "Your Fortnite Crew code", "Copy code", "Redeem my code", "It&#x27;s valid until it&#x27;s activated. Don&#x27;t share it."]]) {
    const h = html(ClubCard, { code: CODE, EN });
    assert.equal(text(h), `${title} ${CODE} ${copy} ${redeem} https://www.kidstoreperu.net/club ${note}`);
    assert.equal([...h.matchAll(/<a href="([^"]*)"/g)].filter((m) => m[1] === URL_).length, 2);
  }
});

test("en el panel se ve igual que en el chat del cliente, y lo que escribe el cliente nunca se vuelve tarjeta", () => {
  const at = new Date().toISOString(), body = `Tu código del Club de Fortnite: ${CODE}\nCanjéalo aquí: ${URL_}\nVale hasta que se active. No lo compartas.`;
  const m = { id: 5, from: "admin", kind: "text", at, text: body, clubCode: CODE };
  const card = html(ClubCard, { code: CODE, EN: false });
  const panel = (list, out = []) => html(Messages, { messages: list, out, dbId: "1", seenByCustomer: 0, total: "", guard: no, zoom: null, onZoom: no, onRetry: no, onDiscard: no });
  assert.ok(panel([m]).includes(card));
  assert.ok(html(Bubble, { m, mine: false, first: true, fresh: false, EN: false, token: "t", onOpen: no, onRetry: no, onDiscard: no }).includes(card));
  assert.ok(panel([{ ...m, text: `Your Fortnite Crew code: ${CODE}` }]).includes(html(ClubCard, { code: CODE, EN: true }))); // el cliente lo lee en inglés
  assert.ok(!panel([{ id: 6, from: "customer", kind: "text", at, text: body }]).includes("<a "));
  // Mientras sale ya se ve la tarjeta; si no salió, el motivo y «Reintentar».
  const sending = { clientId: "x", at, state: "sending", clubCode: CODE };
  assert.ok(panel([], [sending]).includes(card));
  assert.match(text(panel([], [{ ...sending, state: "failed", error: "Ese código ya lo enviaste en el pedido #7." }])), /pedido #7\..*Reintentar/);
});

test("cuántos códigos faltan: uno por Club, y solo se entrega solo si el pedido no lleva nada más", () => {
  const club = (quantity = 1) => ({ slug: "club-turquia", quantity }), other = { slug: "lattices-100", quantity: 3 };
  assert.deepEqual(clubPlan([club()], []), { units: 1, only: true, left: 1 });
  assert.deepEqual(clubPlan([club()], [CODE, "KS-2"]), { units: 1, only: true, left: 0 });
  assert.deepEqual(clubPlan([club(2), club()], [CODE, CODE]), { units: 3, only: true, left: 2 });
  assert.deepEqual(clubPlan([club(), other], []), { units: 1, only: false, left: 1 });
  assert.deepEqual(clubPlan([other], []), { units: 0, only: false, left: 0 });
});

test("mientras prepara el código, la página no parece que ya lo tenga; con dos Clubs se ven los dos", () => {
  const step = (codes, units = 1, EN = false) => text(html(ClubStep, { EN, choice: "code", codes, units, busy: false, error: "", canSendAccess: true, onChoose: no }));
  assert.match(step([]), /Estamos preparando tu código Te llegará por este chat, con un botón para canjearlo/);
  assert.doesNotMatch(step([]) + step([], 1, true), /aquí mismo|right here|Canjear mi código|Redeem my code|https?:/);
  assert.match(step([CODE]), /^Te toca a ti Tu código del Club está listo: canjéalo/);
  assert.doesNotMatch(step([CODE]), /lo que falta/);
  assert.match(step([CODE], 2), /Compraste 2 Clubs: lo que falta te llega por este chat/);
  // Si se cambia uno que no servía, cuenta el nuevo; repetir el mismo no suma.
  assert.deepEqual(lastCodes([undefined, "A", "B"], 1), ["B"]);
  assert.deepEqual(lastCodes(["A", "B", "A"], 2), ["B", "A"]);
  assert.deepEqual([lastCodes(["A", "A"], 2), lastCodes([undefined], 0), lastCodes(["A"], 0)], [["A"], [], ["A"]]);
});

test("pedido entregado con código: al cliente le sale el código antes que «¿ya lo recibiste?»", () => {
  const chat = { info: { closed: null, state: "auto", problem: false }, received: false, review: null, canReopen: false, deliveryShot: null, activationLink: null, activationAt: "", clubCodes: [CODE], patch: no };
  const step = (club, more = {}, pass = null) => text(html(DeliveredStep, { EN: false, pass, club, base: "/x", token: "t", chat: { ...chat, ...more }, later: false, onLater: no, stars: 0, onStars: no, onSent: no, onProblem: no, problemBusy: false, problemError: "", helpHref: "https://wa.me/x" }));
  assert.match(step("only"), /Tu código del Club está listo: canjéalo .*KS-AAAA-BBBB-CCCC Copiar código Canjear mi código .*Cuando ya esté activo, toca las estrellas: Tengo un problema Ya está activo, sin reseña/);
  assert.match(step("some"), /Lo demás de tu pedido ya está entregado\. .*Cuando ya tengas todo, toca las estrellas: Tengo un problema Recibí todo, sin reseña/);
  assert.match(step("some", {}, "some"), /Los Robux de tu Gamepass se acreditan en unos 5 días\./);
  assert.doesNotMatch(step("some", {}, "some"), /ya está entregado/);
  assert.match(step("only", { clubCodes: [CODE, "KS-2222-BBBB"] }), /Tus códigos del Club están listos: canjéalos .*KS-AAAA-BBBB-CCCC .*KS-2222-BBBB Copiar/);
  assert.match(step(null), /¡Pedido entregado! ¿Qué tal te fue\?/); // lo activamos nosotros con su cuenta
  assert.match(step("only", { info: { closed: null, state: "open", problem: true } }), /^Te toca a ti Cuéntanos qué pasó/);
  assert.match(step("only", { received: true, info: { closed: "received", state: "auto", problem: false } }), /¿Qué tal tu compra\?/);
  const says = (slugs, club, problem = false) => customerReplies({ EN: false, status: "delivered", kind: "access", mode: null, accessSent: false, club, problem, newProof: false, reason: false, slugs }).map((r) => r.label);
  const byCode = { option: true, choice: "code", codeSent: true, byCode: true };
  assert.deepEqual(says(["club-turquia"], byCode), ["Mi código no funciona"]);
  assert.deepEqual(says(["club-turquia"], { ...byCode, choice: "access", byCode: false }), []);
  assert.deepEqual(says(["club-turquia", "lattices-100"], byCode, true), ["No me llegó", "Me falta algo"]);
});
