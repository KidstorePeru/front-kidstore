// Monedas de TikTok en la página del pedido: qué se ve en cada paso, el tiempo que queda, la imagen del QR y los códigos que
// no se guardan ni se envían dos veces.
import { test } from "node:test";
import assert from "node:assert/strict";
import { crc32, inflateSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadPage, withHooks } from "./paginas.mjs";

const { default: TiktokStep, OpenTiktok, QrSteps, Stages } = await loadPage("components/orders/TiktokStep.tsx");
const { setServerTime } = await loadPage("lib/clock.ts");
const { clockText, markWent, opensApp, qrPng, readNow, secondsLeft, stageOf, stepNow, tiktokCall, wentFor } = await loadPage("components/orders/tiktokQr.ts");
const { default: DeliveredStep } = await loadPage("components/orders/DeliveredStep.tsx");
const { default: NextStep, buildStep, NoChatStep } = await loadPage("components/orders/NextStep.tsx");
const { default: OrderItems } = await loadPage("components/orders/OrderItems.tsx");
const { default: Bubble } = await loadPage("components/orders/chat/Bubble.tsx");
const { default: MessageList } = await loadPage("components/orders/chat/MessageList.tsx");
const { keepable } = await loadPage("components/orders/chat/useOutbox.ts");
const { customerReplies } = await loadPage("components/orders/chat/quickReplies.ts");
const { hasCode, looksLikeCode, looksLikePassword } = await loadPage("lib/orderChat.ts");
const { qrMatrix } = await loadPage("lib/qr.ts");
const { insideApp } = await loadPage("lib/push.ts");

const no = () => {};
const html = (el, props) => renderToStaticMarkup(createElement(el, props));
const text = (h) => h.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();
const STEPS = ["start", "again", "waiting", "qr", "expired", "approved", "code", "code_sent", "open"];
const step = (name, { EN = false, user = "maria.live", id = 7, left = 90, ...more } = {}) => {
  const state = readNow({ step: name, id, left, user, ...more });
  return html(TiktokStep, { EN, base: "/x", token: "t", state, step: stepNow(state), onState: no, onSay: no, onWrongUser: no });
};
const LINK = "https://www.tiktok.com/passport/web/scan_index/?aid=1459&token=AbCdEfGh1234567890-_AbCdEfGh1234567890";

/** Botones llenos (los que mandan): en cada paso se ve uno como máximo. */
const mains = (h) => [...h.matchAll(/<(?:button|a)[^>]*class="btn w-full btn-success"[^>]*>([^]*?)<\/(?:button|a)>/g)].map(([, t]) => text(t));
const FIRST = "Tú avisas Tú apruebas Cargamos ", SECOND = "Tú avisas (hecho) Tú apruebas Cargamos ", THIRD = "Tú avisas (hecho) Tú apruebas (hecho) Cargamos ";

test("cada paso dice en qué parada va, de quién es el turno y qué toca", () => {
  const is = (h, t, re) => { const all = text(h); assert.ok(all.startsWith(t), all); assert.match(all, re); };
  is(step("start", { id: 0 }), `${FIRST}Te toca a ti Falta un paso: aprobar en TikTok Desde tu app nos dejas entrar y cargamos tus monedas. Tu cuenta: @maria.live ¿No es la tuya? Corrígelo`,
    /En TikTok, toca Perfil y revisa que diga @maria\.live \. Si es otra cuenta, toca su nombre y cámbiate\.(?: .*)? Estoy listo Tócalo cuando tengas .*Nunca te pediremos tu contraseña\.$/);
  is(step("again"), `${SECOND}Te toca a ti Hay que aprobar otra vez Necesitamos que apruebes una vez más para cargar tus monedas.`, / Estoy listo /);
  is(step("waiting", { left: 900 }), `${SECOND}Espera aquí Ya avisamos al equipo Te lo manda una persona: puede tardar unos minutos. No salgas de esta página. Aquí saldrá el QR para aprobar`, /Deja la pantalla encendida/);
  assert.match(text(step("waiting", { left: 600 })), /Estamos demorando un poco\. Sigue aquí/); // ya pasaron 5 minutos
  is(step("qr"), `${SECOND}Te toca a ti Escanea este QR con tu celular Nos dejas entrar a @maria.live para cargar tus monedas. Cargando tu QR… Vence en 1:30`,
    /En este mismo celular Guardar imagen del QR .*Galería\. .*Desde otro celular .*Ya aprobé Pedir otro Aprueba solo desde esta página\. Nunca te mandamos enlaces para aprobar por WhatsApp, redes ni correo\.$/);
  is(step("expired"), `${SECOND}Te toca a ti Se acabó el tiempo. ¿Llegaste a aprobar?`, /Ya aprobé No, pedir otro$/);
  is(step("approved"), `${SECOND}Espera aquí Lo estamos comprobando Quédate en esta página. Si TikTok te manda un código , guárdalo: aquí te saldrá dónde escribirlo.`, /Me llegó un código$/);
  is(step("open"), `${THIRD}No tienes que hacer nada Ya entramos: estamos cargando tus monedas`, /por si TikTok pide un código/);
  assert.match(text(step("start", { id: 0, EN: true, user: null })), /^You tell us You approve We load Your turn One step left: approve on TikTok .*I'm ready/);
  for (const s of STEPS) for (const EN of [false, true]) for (const more of [{}, { why: "account" }, { why: "code" }, { via: "email", bad: true }, { via: "phone", inside: true }, { left: 0 }]) {
    const h = step(s, { EN, ...more }), t = text(h);
    assert.doesNotMatch(t, /oficial|autorizad|garantiza|al instante|siempre|official|guarantee|instant|always|undefined|null/i, `${s} ${EN}`);
    if (EN) assert.doesNotMatch(t, /[áéíóúñ¿¡]| el | tu /, `${s}: queda español`);
    assert.ok(mains(h).length <= 1, `${s}: un solo botón verde, no ${mains(h)}`);
    assert.equal((h.match(/aria-current="step"/g) ?? []).length, 1, `${s}: una sola parada actual`);
  }
});

test("las paradas nunca vuelven atrás: repetir sigue en «Tú apruebas», y con la cuenta abierta ya es «Cargamos»", () => {
  assert.deepEqual(STEPS.map((s) => stageOf(s, {})), [0, 1, 1, 1, 1, 1, 1, 1, 2]);
  assert.deepEqual(["code", "code_sent"].map((s) => stageOf(s, { inside: true })), [2, 2]);
  assert.equal(text(html(Stages, { now: 1, EN: true })), "You tell us (done) You approve We load");
});

test("el código de TikTok: dice dónde buscarlo, tiene su propia casilla y nunca se manda por el chat", () => {
  const phone = step("code", { left: 600, via: "phone" }), mail = step("code", { left: 600, via: "email" });
  assert.ok(text(phone).startsWith(`${SECOND}Te toca a ti TikTok te mandó un código Mira los mensajes de texto del celular de tu cuenta @maria.live . Código de TikTok Enviar código No me llegó`), text(phone));
  assert.match(text(phone), /va solo en esta casilla, nunca en el chat ni por WhatsApp\. Se usa una vez y se borra\. ¿El mensaje habla de cambiar tu contraseña, correo o número\? No lo escribas y avísanos\.$/);
  assert.match(text(mail), /Mira el correo de tu cuenta @maria\.live \. Revisa también Spam\./);
  // El celular ofrece solo el código del SMS; sin `name` ni límite de largo (puede pegar el mensaje entero) y sin mayúsculas ni correcciones raras.
  const input = /<input[^>]*>/.exec(phone)[0];
  for (const a of ['inputMode="numeric"', 'autoComplete="one-time-code"', 'autoCorrect="off"', 'spellCheck="false"', 'translate="no"', 'value=""']) assert.ok(input.toLowerCase().includes(a.toLowerCase()), `${a}: ${input}`);
  assert.doesNotMatch(input, /name=|maxlength|type="password"/i);
  assert.match(/<input[^>]*>/.exec(mail)[0], /inputmode="text"/i); // el del correo puede llevar letras
  assert.match(text(step("code", { left: 600, via: "phone", bad: true })), /Ese código no funcionó .* Escribe el último que te llegó\./);
  assert.match(text(step("code", { left: 600, via: "phone", inside: true })), /^Tú avisas \(hecho\) Tú apruebas \(hecho\) Cargamos .*Ya estamos en tu cuenta y TikTok pide un código para seguir\./);
  assert.ok(text(step("code_sent", { left: 300 })).startsWith(`${SECOND}Espera aquí Recibimos tu código Lo estamos poniendo en TikTok.`));
  assert.match(text(step("code_sent", { left: 300 })), /¿Lo escribiste mal\? Corrígelo$/);
  assert.match(text(step("code_sent", { left: 0 })), /Tu código se venció Ya lo borramos\. .*si hace falta otro, te lo pedimos aquí\. ¿Te llegó otro código\? Escríbelo$/); // sigue teniendo dónde escribirlo
  // Se pasó el tiempo mientras miraba: empieza otra vez, salvo que ya estemos en su cuenta.
  assert.match(text(step("code", { left: 0 })), /Se pasó el tiempo del código No pasa nada\. .* Estoy listo /);
  for (const [name, more] of [["code", { left: 0 }], ["open", { why: "code" }]]) assert.match(text(step(name, { inside: true, ...more })), /Espera aquí Ya entramos: estamos cargando tus monedas .*Se pasó el tiempo del código y la casilla se cerró\. .* Ya tengo el código$/);
  assert.doesNotMatch(text(step("open")), /tiempo del código/);
  assert.match(text(step("again", { why: "code" })), /Se pasó el tiempo del código/);
  // Vive solo en su casilla: ni en el navegador ni en la dirección, y sale con su propio nombre (los registros esconden `otp`).
  const code = readFileSync(new URL("../src/components/orders/TiktokStep.tsx", import.meta.url), "utf8");
  assert.equal(code.split("\n").filter((l) => /\botp\b/.test(l)).length, 5);
  assert.doesNotMatch(code, /action: "code"; code:/);
});

test("fue a TikTok con el botón: al volver se le pregunta cómo le fue, aunque se recargue la página; solo se guarda el número del paso", () => {
  const kept = new Map(), before = globalThis.sessionStorage;
  Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } });
  try {
    assert.equal(wentFor(7), false);
    assert.doesNotMatch(text(step("expired", { id: 9 })), /undefined/);
    markWent(7);
    assert.deepEqual([...kept.values()], ["7"]);
    assert.deepEqual([wentFor(7), wentFor(8), wentFor(0)], [true, false, false]);
  } finally { Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: before }); }
  assert.equal(wentFor(7), false); // sin almacenamiento no falla
});

test("reconoce cuándo abrió su pedido dentro de otra app, y no se confunde con un navegador ni con la web instalada", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)", android = "Mozilla/5.0 (Linux; Android 14; SM-A155M";
  const seen = [
    [`${iphone} Mobile/22B83 Instagram 360.0.0.30.109`, "Instagram"], [`${android}; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 Instagram 360.0`, "Instagram"],
    [`${iphone} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0]`, "Facebook"], [`${android}; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0]`, "Facebook"],
    [`${android}; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 trill_370 BytedanceWebview`, "TikTok"], [`${android}; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36`, "app"], [`${iphone} Mobile/22B83`, "app"],
    [`${iphone} Version/18.1 Mobile/15E148 Safari/604.1`, null], [`${iphone} CriOS/131.0 Mobile/15E148 Safari/604.1`, null], [`${android}) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36`, null],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", null],
  ];
  for (const [ua, name] of seen) assert.equal(insideApp(ua, false), name, ua);
  assert.equal(insideApp(`${iphone} Mobile/22B83`, true), null); // instalada en el iPhone
});

test("si se abrió otra cuenta lo dice y pide cambiar a la del pedido; no culpa al QR", () => {
  const t = text(step("again", { why: "account" }));
  assert.ok(t.startsWith(`${SECOND}Te toca a ti Se abrió otra cuenta Tienes que aprobar con @maria.live . Cámbiate de cuenta y toca «Estoy listo». Tu cuenta: @maria.live ¿No es la tuya? Corrígelo En TikTok, toca Perfil , luego el nombre de la cuenta, y elige @maria.live .`), t);
  assert.match(t, / Estoy listo /);
  assert.doesNotMatch(t, /no pudimos entrar/);
  assert.match(text(step("again", { why: "account", EN: true })), /A different account was opened You need to approve with @maria\.live/);
  assert.equal(tiktokCall("again", false, { id: 7, user: "ana", why: "account" }).title, "Se abrió otra cuenta. En TikTok cámbiate a @ana y toca «Estoy listo»");
});

test("si su «Estoy listo» venció sin que lo atendiéramos se le dice, en la tarjeta y en el chat; la primera vez, no", () => {
  const missed = /Pasaron 15 minutos y no alcanzamos a atenderte\.? Toca «Estoy listo» otra vez cuando puedas/;
  for (const t of [step("start"), step("waiting", { left: 0 })].map(text)) { assert.match(t, missed); assert.match(t, / Estoy listo Tócalo cuando/); }
  assert.match(tiktokCall("start", false, { id: 7, user: "ana" }).title, missed);
  assert.doesNotMatch(text(step("start", { id: 0 })) + tiktokCall("start", false, { id: 0, user: "ana" }).title, /15 minutos/);
});

test("esperando el QR con la tienda cerrada no se le tiene mirando la pantalla: se le dice cuándo volver", async () => {
  const at = (when, name, more) => withHooks(() => ({ useSyncExternalStore: (_, get) => get() }), (Swap) => {
    setServerTime(when);
    const state = readNow({ step: name, id: 7, left: 600, user: "ana" });
    return text(renderToStaticMarkup(createElement(Swap, null, createElement(TiktokStep, { EN: false, base: "/x", token: "t", state, step: name, onState: no, onSay: no, onWrongUser: no, ...more })))).replaceAll("\u00a0", " ");
  });
  const night = "2026-12-30T04:30:00Z", noon = "2026-12-29T17:00:00Z"; // 11:30 p. m. y 12:00 m. en Perú
  try {
    const closed = await at(night, "waiting");
    assert.match(closed, / Estamos fuera de horario Avisamos al equipo, pero puede que nadie lo vea ahora Si alguien lo ve, aquí te saldrá cómo aprobar\. Si no sale nada, vuelve mañana a las 9:00 a\. m\. \(hora de Perú\) y toca «Estoy listo» otra vez\./);
    assert.doesNotMatch(closed, /No salgas|pantalla encendida|Esperando|lo atendemos/);
    assert.match(await at(night, "waiting", { EN: true }), /come back tomorrow at 9:00 AM \(Peru time\) and tap “I'm ready” again/);
    assert.match(await at(noon, "waiting"), / Espera aquí Ya avisamos al equipo .*No salgas de esta página/);
    // Se venció pasadas las 11 p. m.: en la computadora no se sabe si aprobó, así que «Ya aprobé» va sin pedirle que espere a mañana.
    const late = await at(night, "expired");
    assert.match(late, /toca «Ya aprobé»\. Si no llegaste a aprobar, pide otro mañana a las 9:00 a\. m\. \(hora de Perú\): ahora estamos fuera de horario\. Ya aprobé No, pedir otro$/);
    assert.doesNotMatch(late, /Toca el botón cuando estemos atendiendo/);
    assert.doesNotMatch(await at(noon, "expired"), /fuera de horario/);
    assert.match(await at(night, "start"), /lo atendemos mañana a las 9:00 a\. m\. .*Toca el botón cuando estemos atendiendo/);
  } finally { setServerTime(new Date().toUTCString()); }
  assert.match(text(step("waiting")), / Espera aquí /); // los hooks quedaron como estaban
});

test("al acabarse el tiempo no espera al servidor: vuelve al botón o dice que se venció", () => {
  const at = (name, left) => ({ step: name, id: 7, user: "ana", left, at: 100 });
  assert.equal(secondsLeft(at("qr", 90), 100), 90);
  assert.equal(secondsLeft(at("qr", 90), 100.4), 90);
  assert.equal(secondsLeft(at("qr", 90), 131), 59);
  assert.equal(secondsLeft(at("qr", 90), 500), 0);
  assert.equal(stepNow(at("qr", 90), 189), "qr");
  assert.equal(stepNow(at("qr", 90), 190), "expired");
  assert.equal(stepNow(at("waiting", 900), 999), "waiting");
  assert.equal(stepNow(at("waiting", 900), 1000), "start");
  assert.deepEqual([699, 700].map((now) => stepNow(at("code", 600), now)), ["code", "again"]);
  assert.equal(stepNow({ ...at("code", 600), inside: true }, 700), "open");
  assert.equal(stepNow(at("code_sent", 300), 400), "code_sent"); // el equipo pudo usarlo en el último segundo: lo dice el servidor
  for (const s of ["start", "again", "expired", "approved", "open"]) assert.equal(stepNow(at(s), 9999), s); // sin tiempo: no cambian solos
  assert.deepEqual([90, 60, 9, 0].map(clockText), ["1:30", "1:00", "0:09", "0:00"]);
  assert.equal(readNow(null), null);
});

test("el chat solo avisa de lo que le toca a él", () => {
  assert.deepEqual(STEPS.map((s) => tiktokCall(s, false, { id: 7, user: "ana" })?.label ?? null), ["Ver el paso", "Ver el paso", null, "Ir a aprobar", "Ver el paso", null, "Ir a la casilla", null, null]);
  assert.match(tiktokCall("code", false, { id: 7, user: "ana" }).title, /Va en la casilla, no en el chat/);
  for (const s of STEPS) assert.equal(!!tiktokCall(s, true, { id: 7, user: "ana" }), !!tiktokCall(s, false, { id: 7, user: "ana" }));
});

for (const look of [undefined, "5L6"]) test(`la imagen del QR es un PNG entero, con margen blanco y el mismo dibujo (${look ?? "el de siempre"})`, () => {
  const png = Buffer.from(qrPng(LINK, look));
  assert.equal(png.subarray(0, 8).toString("latin1"), "\x89PNG\r\n\x1a\n");
  const parts = {};
  for (let i = 8; i < png.length;) {
    const len = png.readUInt32BE(i), body = png.subarray(i + 4, i + 8 + len);
    assert.equal(png.readUInt32BE(i + 8 + len), crc32(body));
    parts[body.subarray(0, 4)] = body.subarray(4);
    i += 12 + len;
  }
  assert.deepEqual(Object.keys(parts), ["IHDR", "IDAT", "IEND"]);
  const side = parts.IHDR.readUInt32BE(0), m = qrMatrix(LINK, look), scale = side / (m.length + 8), raw = inflateSync(parts.IDAT), row = 1 + Math.ceil(side / 8);
  assert.ok(side >= 900 && Number.isInteger(scale));
  assert.equal(raw.length, row * side);
  const black = (x, y) => ((raw[y * row + 1 + (x >> 3)] >> (7 - (x & 7))) & 1) === 0;
  for (let y = 0; y < m.length + 8; y++) for (let x = 0; x < m.length + 8; x++) {
    const want = m[y - 4]?.[x - 4] ?? false;
    for (const d of [0, scale - 1]) assert.equal(black(x * scale + d, y * scale + d), want, `${x},${y}`);
  }
});

test("el enlace del QR solo sirve para la imagen y para el botón del celular", () => {
  const code = readFileSync(new URL("../src/components/orders/TiktokStep.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(code, /localStorage|sessionStorage|console\./);
  assert.match(readFileSync(new URL("../src/components/orders/tiktokQr.ts", import.meta.url), "utf8"), /markWent = \(id: number\) => \{ try \{ sessionStorage\.setItem\(WENT, String\(id\)\); \} catch/); // solo el número del paso
  // Llega, se comprueba y se dibuja. Al documento solo va en un celular, y solo el que abre la app.
  assert.deepEqual(code.split("\n").filter((l) => /\burl\b/.test(l)).map((l) => l.trim()), [
    "const { data, status } = await api<{ id: number; url: string; look?: string }>(`${base}/tiktok/qr`, { signal: cut.signal, cache: \"no-store\", timeoutMs: 10_000 });",
    "const url = tiktokQrUrl(data.url);", "if (!url) throw new Error(\"QR\");", "if (onTouch() && !opensApp(url)) markWent(id); // sin botón no se sabe si lo aprobó: al vencer se le pregunta", "const file = new File([qrPng(url, data.look)], \"qr-tiktok.png\", { type: \"image/png\" });",
    "setQr({ file, src, link: onTouch() && opensApp(url) ? url : \"\" });",
  ]);
  assert.deepEqual(code.match(/\S+qr\.link\S/g), ["!!qr.link)", "link={qr.link}"], "si hay botón, y en el botón");
  // Si no se puede dibujar, se le dice en vez de cargar para siempre.
  assert.match(code, /setQr\(\{ file, src, link: [^\n]+\}\);\s+\} catch \{ setTrouble\("bad"\); \}/);
});

test("pasos para aprobarlo con un celular o con otra pantalla; en iPhone se dice qué elegir", () => {
  assert.match(text(html(QrSteps, { EN: false, ios: true })), /y elige «Guardar imagen»\. También sirve una captura de pantalla\./);
  assert.doesNotMatch(text(html(QrSteps, { EN: false, ios: false })), /elige «Guardar imagen»/);
  assert.match(text(html(QrSteps, { EN: true, ios: true })), /choose “Save Image”.*Gallery.*Point your phone's camera at the QR.*Camera won't read it\? On TikTok: Profile/);
  assert.match(text(html(QrSteps, { EN: false, ios: false })), /Apunta al QR con la cámara de tu celular y abre el enlace\. 2 Si TikTok te pregunta, acepta\. 3 Vuelve aquí y toca «Ya aprobé»\. ¿La cámara no lo lee\? En TikTok: Perfil/);
});

test("en el celular, «Aprobar en TikTok» es un enlace normal en la misma pestaña, sin decir de qué web viene ni mostrar la dirección", () => {
  const url = "https://www.tiktok.com/t/ZTinventado9/", see = (o) => html(OpenTiktok, { link: url, again: false, EN: false, ...o });
  assert.match(see(), /<a href="https:\/\/www\.tiktok\.com\/t\/ZTinventado9\/" rel="noopener noreferrer" class="btn w-full btn-success">/);
  assert.match(see({ again: true }), /btn-secondary/);
  assert.doesNotMatch(see(), /target=|onclick/i);
  assert.equal(text(see()), "Aprobar en TikTok Se abre tu TikTok. Si te pregunta, acepta, y después vuelve aquí.");
  assert.match(text(see({ EN: true })), /^Approve on TikTok Your TikTok opens\./);
  assert.equal(text(see({ again: true })), "Abrir TikTok otra vez");
  assert.deepEqual([url, LINK, "https://malo.example/https://www.tiktok.com/t/x/", ""].map(opensApp), [true, false, false, false]);
});

test("mientras se verifica el pago ya sabe lo que viene, y nada dice que cargamos «a su ID» ni pide códigos", () => {
  const build = (status, EN = false) => buildStep({ EN, isNew: false, closed: false, status, note: null, kind: "uid", mode: "qr", access: { accounts: [], open: [], left: 0 }, accessSent: false,
    canSendAccess: false, refund: null, newProof: false, refundShot: false, clubCode: false, clubSent: false, gifts: null, giftNode: null, bot: "x" });
  const see = (s) => text(html(NextStep, { step: s, EN: false, proof: { busy: false, error: "", failed: null, take: no }, onDo: no }));
  assert.match(see(build("payment_review")), /vuelve aquí con tu celular a mano: aprobarás en TikTok que entremos a cargar tus monedas\. Nunca te pedimos tu contraseña\./);
  assert.match(see(build("processing")), /aprobar en TikTok/);
  assert.doesNotMatch(see(build("processing")), /tu ID|recarga a/);
  assert.match(build("payment_review", true).text, /approve on TikTok/);
  const wa = (qr) => text(html(NoChatStep, { EN: false, status: "processing", note: null, orderId: 9, refund: null, qr }));
  assert.match(wa(true), /Nunca te pediremos tu contraseña ni códigos por WhatsApp/);
  assert.match(wa(false), /código de verificación que te pediremos/);
});

test("entregado: cómo comprobar en TikTok que la sesión ya no está, también después de la reseña", () => {
  const open = { closed: null, state: "auto", problem: false };
  const see = (tiktok, chat = {}, later = false, EN = false) => text(html(DeliveredStep, { EN, tiktok, pass: null, club: null, base: "/x", token: "t", later, onLater: no, stars: 0, onStars: no, onSent: no, onProblem: no,
    problemBusy: false, problemError: "", helpHref: "https://wa.me/x", chat: { info: open, received: false, review: null, canReopen: false, deliveryShot: null, activationLink: null, activationAt: "", clubCodes: [], patch: no, ...chat } }));
  const how = /Ya cerramos la sesión que abrimos\. Compruébalo en TikTok: Perfil → tres rayitas → Ajustes y privacidad → Seguridad y permisos → Administrar dispositivos\./;
  const got = { info: { ...open, closed: "received" }, received: true }, review = { rating: 5, comment: "", consent: true, status: "approved", withImage: false };
  assert.match(see(true), /¡Monedas cargadas! ¿Qué tal te fue\? .*Ya las tengo, sin reseña/);
  for (const t of [see(true), see(true, got), see(true, got, true), see(true, { ...got, review }), see(true, { review: { ...review, rating: 1 } })]) assert.match(t, how);
  assert.match(see(true, {}, false, true), /Manage devices/);
  assert.doesNotMatch(see(false) + see(false, { ...got, review }), /sesión|TikTok/);
});

test("un código no se guarda en el navegador ni se reintenta, y el número de operación sí pasa", () => {
  for (const t of ["1234", " 12-34 56 ", "123 456", "12—34—56", "12  34", "mi código es 123456", "my code: 4821"]) assert.deepEqual([looksLikeCode(t), hasCode(t)], [true, true], t);
  for (const t of ["123", "1234567", "operación 01234567", "¿qué código?", ""]) assert.deepEqual([looksLikeCode(t), hasCode(t)], [false, false], t);
  assert.deepEqual([looksLikeCode("compré 1000 monedas"), hasCode("compré 1000 monedas")], [false, true]); // no se le avisa, pero ante la duda no se guarda
  for (const t of ["mi contraseña es Hola1234", "clave: Hola1234"]) assert.deepEqual([looksLikePassword(t), hasCode(t)], [true, true], t);
  assert.deepEqual([looksLikePassword("¿me piden contraseña?"), hasCode("¿me piden contraseña?")], [false, false]);
  const item = (text_, more) => ({ clientId: text_, kind: "text", text: text_, state: "sending", at: new Date().toISOString(), after: 0, ...more });
  const list = [item("hola"), item("123456"), item("me salió 12 34 56"), item("mi clave es Hola1234"), item("••••", { state: "failed", barred: true }), item("listo", { state: "sent" })];
  assert.deepEqual(keepable(list, true).map((i) => i.text), ["hola"]);
  assert.deepEqual(keepable([item("123456")], false).map((i) => i.text), ["123456"]); // en los demás juegos el código sí hace falta
  const bubble = (out) => text(html(Bubble, { out, mine: true, first: true, fresh: false, EN: false, token: "t", onOpen: no, onRetry: no, onDiscard: no }));
  assert.match(bubble(item("hola", { state: "failed" })), /No se envió Reintentar/);
  assert.equal(bubble(item("••••", { state: "failed", barred: true, error: "Parece un código." })), "Tú: •••• Parece un código.");
});

test("en el chat no se repite lo que dice la tarjeta, se le habla a él y ninguna respuesta rápida ofrece mandar un código", () => {
  const messages = ["tt_ready", "tt_qr", "tt_ok", "tt_code", "tt_code_sent", "tt_open", "tt_again", "tt_other"].map((status, i) => ({ id: i + 1, from: "system", kind: "status", status, at: new Date().toISOString() }));
  const t = text(html(MessageList, { messages, pending: [], keyOf: (m) => String(m.id), seen: 0, openedAt: 9, token: "t", EN: false, onOpen: no, onRetry: no, onDiscard: no }));
  assert.match(t, /Estamos cargando tus monedas/);
  assert.doesNotMatch(t, /El cliente|QR|Avisaste|código|otra cuenta|otra vez/);
  const replies = (status, codeBox = false) => customerReplies({ EN: false, status, kind: "uid", mode: "qr", accessSent: false, club: null, problem: false, newProof: false, reason: false, slugs: ["tiktok-1000-monedas", "tiktok-500-monedas"], codeBox });
  assert.deepEqual(replies("processing").map((r) => r.label), ["No se abrió TikTok", "No pude aprobar", "Me equivoqué de usuario", "¿Cuánto falta?"]);
  assert.deepEqual(replies("processing", true).map((r) => [r.label, r.text])[0], ["No me llegó el código", "No me llegó el código de TikTok."]);
  assert.ok(replies("payment_review").some((r) => r.text === "Me equivoqué de usuario. El correcto es: "));
});

test("en «Tu compra» se ve a qué usuario van las monedas", () => {
  const items = [{ id: "tiktok-1000-monedas", name: "1,000 Monedas", price: 45.9, quantity: 1, image: "", details: { gameName: "maria.live" } }];
  const h = html(OrderItems, { EN: false, order: { items, createdAt: new Date().toISOString(), paymentMethod: "yape", total: 45.9, currency: "PEN" } });
  assert.match(text(h), /Usuario de TikTok: @maria\.live/);
  assert.match(h, /\/games\/tiktok\.jpg/);
});

test("la página del pedido no se guarda en el navegador ni por el camino", async () => {
  const rules = await (await import("../next.config.ts")).default.headers();
  assert.deepEqual(rules.filter((r) => r.source === "/mi-pedido").flatMap((r) => r.headers.map((h) => `${h.key}: ${h.value}`)), ["Referrer-Policy: no-referrer", "Cache-Control: private, no-store"]);
});
