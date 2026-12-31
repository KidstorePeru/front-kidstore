"use client";
// La conversación de un pedido: qué falta hacer, los mensajes y todos sus datos en una pantalla.
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, Ban, Camera, CheckCheck, ChevronDown, ClipboardList, Copy, ImagePlus, Link2, Loader2, Lock, LockOpen,
  LogIn, MessageCircle, MessageCircleWarning, MoreHorizontal, PackageCheck, RotateCw, ShieldCheck, Ticket, Undo2, UserPen, UserX, WifiOff, X, XCircle, type LucideIcon,
} from "lucide-react";
import AutoBox from "@/components/admin/AutoBox";
import Dialog from "@/components/ui/Dialog";
import { parseActivationLink } from "@/lib/activationLink";
import { autoConfirmNote, autoValid, isGiftRow, isMixed, needsHands, noSlotInTime, noTimeLeft, partsOf, undone } from "@/lib/autoOrders";
import { clubGoesByCode, clubMessageCode, clubPlan } from "@/lib/club";
import type { ChatMessage } from "@/lib/orderChat";
import { CLUB_CODE_PRODUCT, directModes, fnRegion } from "@/lib/paymentProof";
import { useFlatPhone, useLowView, usePhone } from "@/lib/phoneView";
import { breakAt, breakSoon, breakText } from "@/lib/serviceHours";
import { useChatScroll } from "@/lib/useChatScroll";
import { handOver, handOverSeen, handOverWanted, type HandOpts } from "../handOver";
import { deliveryFields, isKnownMethod, money, orderInfoText, paymentLabel, waPhone } from "../orderFields";
import { ask, snack } from "../panel/ask";
import { StatusPill, statusOf } from "../panel/status";
import { copyText } from "../panel/ui";
import { deliveryWarnings, expectedUsd, hasDanger, orderWarnings, paymentWarnings, realItems, type OrderWarning } from "../priceCheck";
import { ProductImage } from "../ProductThumb";
import { quickReplies } from "../quickReplies";
import { RegionTags } from "../RegionTag";
import { ErrorLine, Note } from "./bits";
import { Messages, ToBottom } from "./Bubbles";
import { chatDoubts, shownName } from "./claims";
import { Composer, type ComposerHandle } from "./Composer";
import { customerCard, rejectedBefore } from "./customer";
import { call, inDoubt, inTime, OFFLINE, PHOTOS_MS, recheck, SHORT_MS, UNSURE } from "./net";
import { type NextChat, visitChat, waited } from "./next";
import { autoNote, hasClub, orderNotes } from "./notes";
import { OrderInfo } from "./OrderInfo";
import { Products, Units, WHOLE } from "./Products";
import { ClubSheet, ConfirmSheet, DeliverSheet, QrSheet, RefundSheet, RejectSheet, type SheetKind, useShots } from "./Sheets";
import { useShopIndex, useUsdRate } from "./shop";
import { imageFiles, type Outgoing, type Sent, useDraft } from "./store";
import { canSendQr, CLOSED_TIKTOK, isTiktok, QR_IN_CHAT, stepNow, type TiktokLive, tiktokTurn, tiktokUserOf, wroteAfter } from "./tiktok";
import { TIKTOK_READY_SECONDS } from "@/lib/tiktok";
import { TiktokBar } from "./TiktokBar";
import { findTiktokQr, type TiktokQr } from "./tiktokSend";
import { type ChatOrder, type SetStatus, type StatusOpts, UNPAID } from "./types";
import { useAdminChat } from "./useAdminChat";
import { useTiktok } from "./useTiktok";
import { WarningBar } from "./Warnings";
import { deliveriesOf, fortniteAccess } from "./what";

const WIDE = 700;
const DONE: Record<string, string> = { verificar: "De vuelta en «Pago por verificar»", procesando: "Pago confirmado", entregado: "Pedido entregado", rechazado: "Pago rechazado", reembolsado: "Reembolso guardado" };

/** Pedidos con un cambio de estado en camino: dos clics seguidos hacen uno solo. */
const saving = new Map<string, { ui: string; reached: () => void }>();

export function ChatPanel({ order, now, onSetStatus, back, orders, next, onOpen, onRead }: {
  order: ChatOrder;
  now: number;
  onSetStatus: SetStatus;
  /** Celular: a dónde vuelve la flecha y cuántos chats más tienen mensajes sin leer. */
  back?: { to: string; others: number; run: () => void };
  /** Todos los pedidos del panel: de aquí salen los demás del mismo cliente. */
  orders?: ChatOrder[];
  /** El siguiente que espera algo (sin contar este). */
  next?: NextChat | null;
  onOpen?: (dbId: string) => void;
  /** Alguien está viendo este chat. */
  onRead?: () => void;
}) {
  const { messages, loaded, live, patch } = useAdminChat(order.dbId, onRead);
  const status = live.status || order.status, unpaid = UNPAID.includes(status), after = status === "entregado" || status === "reembolsado";
  // `withClub`: falta entregar el Club · `sold`: el pedido lo lleva, aunque ya se le haya enviado (puede necesitar otro código). Igual
  // `link`, con el de la prueba de Nitro: vale 24 h y quizá necesite otro.
  const club = live.club, withClub = hasClub(order, live), sold = withClub || order.items.some((i) => i.slug === CLUB_CODE_PRODUCT), link = directModes(order.items.map((i) => i.slug ?? "")).includes("key");
  useEffect(() => { visitChat(order, orders ?? [order], now); }, [order, orders, now]);

  // ── Envío ──
  const [done, setDone] = useState<{ what: string; at: number; items?: number[]; paid?: boolean } | null>(null); // lo que se acaba de resolver: ofrece el siguiente · `items`: solo esa parte · `paid`: el pago
  // Le llegó un código del Club. Si con él el servidor pasó el pedido a Entregado, se ve al instante.
  const onCode = useCallback((r: Sent) => {
    patch((l) => ({ ...l, ...(r.delivered ? { status: "entregado", newProof: false } : {}), club: l.club && { ...l.club, codeSent: true } }));
    if (r.delivered) setDone({ what: DONE.entregado, at: r.id ?? 0 });
  }, [patch]);
  const onSent = useCallback((m: Outgoing, r: Sent) => { if (m.clubCode) onCode(r); }, [onCode]);
  const draft = useDraft(order.dbId, onSent);
  const composer = useRef<ComposerHandle>(null);
  const out = draft.out.filter((m) => !messages.some((x) => x.clientId === m.clientId || (m.id != null && x.id === m.id)));
  const toMessage = (text: string): Outgoing => {
    // Club Global: si pegas el mensaje del código (o solo el código), le llega como código con su botón.
    const clubCode = sold ? clubMessageCode(text) : null;
    if (clubCode) return { clubCode };
    // Prueba de Nitro: si mandas solo el link, le llega como tarjeta con «Activar mi Nitro» y los pasos.
    return link && parseActivationLink(text) === text ? { activationLink: text } : { text };
  };
  const codes = useMemo(() => [...new Set(messages.flatMap((m) => (m.clubCode ? [m.clubCode] : [])))], [messages]);
  const linkSent = messages.some((m) => !!m.activationLink), access = withClub && fortniteAccess(order, messages);
  const off = breakAt(now) ?? breakSoon(now), offText = off ? breakText(off, now < off.from, false) : "";
  const groups = useMemo(() => quickReplies(order, status, offText), [order, status, offText]);

  // ── Comprobar el pedido contra el catálogo, la tienda del día y el tipo de cambio ──
  const shop = useShopIndex(order.items, now), rate = useUsdRate(order.currency === "USD");
  const real = useMemo(() => realItems({ items: order.items, createdAt: order.createdAt, status }, shop), [order, status, shop]);
  const customer = useMemo(() => customerCard(order, orders ?? [order]), [order, orders]);
  const hour = Math.floor(now / 3_600_000);
  const said = useMemo(() => chatDoubts(messages), [messages]);
  const check = useCallback((always: boolean): OrderWarning[] => {
    const list = [...(always ? paymentWarnings : orderWarnings)({ ...order, status }, { usdRate: rate, shop, now: hour * 3_600_000 }), ...(always || UNPAID.includes(status) ? said : [])], n = rejectedBefore(customer, status);
    if (!n) return list;
    const info = list.filter((w) => w.tone === "info");
    return [...list.filter((w) => w.tone !== "info"), { id: "rejected", tone: "warn", text: n === 1 ? "A este cliente ya le rechazaste un pago antes." : `A este cliente ya le rechazaste ${n} pagos antes.` }, ...info];
  }, [order, status, rate, shop, hour, customer, said]);
  const warnings = useMemo(() => check(false), [check]);
  const toDeliver = useMemo(() => [...deliveryWarnings({ ...order, status }, { usdRate: rate, shop, now: hour * 3_600_000 }), ...said], [order, status, rate, shop, hour, said]);
  const notes = useMemo(() => orderNotes(order, status, live, linkSent, access), [order, status, live, linkSent, access]);

  // ── Cambios de estado ──
  const [sheet, setSheet] = useState<SheetKind | null>(() => (handOverWanted(order.dbId) && status === "procesando" ? "part" : null)); // desde Pedidos, con «Ya lo entregué»
  useEffect(handOverSeen, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doubt, setDoubt] = useState<string | null>(null); // el estado que se pidió, si no se sabe si se guardó
  const resolved = (what: string) => setDone({ what: DONE[what] ?? "Problema resuelto", at: messages.at(-1)?.id ?? 0, paid: what === "procesando" });
  const [info, setInfo] = useState(false); // «Datos del pedido» en pantallas angostas
  const shots = useShots();
  const [seenStatus, setSeenStatus] = useState(status); // el estado que se veía al abrir la ventana
  // Monedas de TikTok con el pago confirmado: su paso va en una barra propia (hasta que llega, el primero).
  const tt = useMemo<TiktokLive | null>(() => (status === "procesando" && isTiktok(order) ? live.tiktok ?? { step: "start", id: 0, user: tiktokUserOf(order) } : null), [status, order, live.tiktok]);
  const desk = useTiktok(order.dbId, tt, (t) => patch({ tiktok: t }));
  const openSheet = (k: SheetKind) => { shots.reset(); desk.clear(); setError(""); setDoubt(null); setInfo(false); setSeenStatus(status); setSheet(k); };
  if (doubt && doubt === status) { // sí se había guardado: la duda se va sola
    setDoubt(null); setError(""); setSheet(null);
    resolved(doubt);
  // Alguien lo cambió con la ventana abierta: se cierra, para no confirmar lo que otra persona acaba de rechazar.
  } else if (sheet && !busy && seenStatus !== status) {
    setSheet(null);
    setError(`Este pedido acaba de pasar a «${statusOf(status).label}». Revísalo antes de seguir.`);
  }
  if (sheet === "qr" && desk.arrived) setSheet(null);
  // Lo que va a mano y lo que sale solo, cada uno por su lado: «Ya lo entregué» marca lo primero y el pedido sigue en curso.
  const pieces = partsOf({ auto: order.auto, items: order.items.map((i, n) => ({ ...i, name: real[n].name })) }), mixed = status === "procesando" && isMixed(pieces);
  const deliver = () => openSheet(mixed ? "part" : "deliver");
  // Con la ventana abierta, otra persona ya lo marcó (o al final salió solo): no queda nada que marcar.
  if (sheet === "part" && !busy && !pieces.some((p) => p.state !== "auto")) {
    setSheet(null); setDoubt(null);
    setError("Esa parte ya figura entregada. Revisa cómo quedó el pedido.");
  }
  async function handPart(items: number[], o: HandOpts) {
    setBusy(true); setError("");
    const r = await handOver(order.dbId, items, o);
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    setSheet(null); shots.reset();
    if (r.delivered) { patch({ status: "entregado", newProof: false }); resolved("entregado"); }
    else setDone({ what: r.left?.length ? `Entregado. Falta: ${r.left.join(", ")}` : "Entregado", at: messages.at(-1)?.id ?? 0, items });
  }
  const closeSheet = () => { if (!busy) { setSheet(null); desk.clear(); } };

  // Se guardó pero la respuesta se perdió por el camino: el chat ya muestra el estado nuevo. Se dan 4 s por si aún llega.
  useEffect(() => {
    const s = saving.get(order.dbId);
    if (s?.ui === status) setTimeout(s.reached, 4_000);
  }, [order.dbId, status]);

  async function setStatus(ui: string, opts?: StatusOpts) {
    if (saving.has(order.dbId)) return;
    setBusy(true); setError(""); setDoubt(null);
    const seen = new Promise<true>((ok) => { saving.set(order.dbId, { ui, reached: () => ok(true) }); });
    const r = await inTime(Promise.race([onSetStatus(order.dbId, ui, { ...opts, from: status }), seen]), opts?.images?.length || order.auto?.some(isGiftRow) ? PHOTOS_MS : SHORT_MS) // con un regalo automático, el servidor le pregunta antes a tu panel
      .finally(() => { saving.delete(order.dbId); setBusy(false); });
    if (r === null) recheck(order.dbId); // repetirlo no lo hace dos veces: va con el estado que se veía (`from`)
    if (r !== true) {
      const why = r ?? UNSURE;
      setError(why); setDoubt(inDoubt(why) && ui !== status ? ui : null);
      return;
    }
    setSheet(null); shots.reset();
    patch({ status: ui, newProof: false }); // se ve al instante; el chat trae el resto enseguida
    resolved(ui);
  }
  const autoText = autoConfirmNote({ ...order, items: order.items.map((i, n) => ({ ...i, name: real[n].name })) });
  const confirmPayment = () => {
    if (isTiktok(order) || check(true).length || autoText) openSheet("confirm");
    else void setStatus("procesando");
  };

  // Reabrir / cerrar el chat de un pedido entregado o reembolsado.
  async function setChatState(state: "open" | "closed") {
    setBusy(true); setError("");
    const { ok, status: code, json, late } = await call(`/api/admin-orders/${order.dbId}/chat`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state }) });
    setBusy(false);
    if (ok && json.success) {
      if (state === "closed" && live.chat.problem) resolved("resuelto");
      patch((l) => ({ ...l, chat: { ...l.chat, state, closed: state === "closed" ? "admin" : null, problem: state === "open" ? l.chat.problem : false } }));
    } else setError(late ? UNSURE : !code ? OFFLINE : typeof json.error === "string" ? json.error : `No se pudo cambiar (error ${code}).`);
  }

  /** Club: con un código ya enviado, entrar a su cuenta puede activarlo (y cobrarlo) dos veces. */
  const guard = async () => !(withClub && (club?.codeSent || codes.length) && status === "procesando") || !!(await ask({
    title: "Ya le enviaste un código del Club", tone: "danger", confirm: "Ya lo anulé: ver acceso",
    body: `Si ahora lo activas con su cuenta, ${codes.length ? `el código ${codes.join(", ")}` : "ese código"} seguirá sirviendo y el Club se cobraría dos veces.\n\nPrimero anúlalo en kidstoreperu.net y después entra a su cuenta.`,
  }));

  /** El código del Club o el link del Nitro escritos en la caja ya son la entrega: con algo en rojo, se pregunta. */
  const hold = (m: Outgoing) => (!(m.clubCode || m.activationLink) || !hasDanger(toDeliver) ? null : ask({
    title: "Algo no cuadra en este pedido", tone: "danger", confirm: "Ya lo revisé: enviarlo",
    body: `${toDeliver.filter((w) => w.tone === "danger").slice(0, 4).map((w) => w.text).join("\n\n")}\n\nLo que envíes ya no se puede recuperar.`,
  }).then((r) => !!r));

  // ── QR de TikTok ──
  const lastTt = (...steps: string[]) => messages.findLastIndex((m) => steps.includes(m.status ?? ""));
  const ttReadyAt = Date.parse(messages[lastTt("tt_ready")]?.at ?? "");
  const qrDone = (ok: boolean) => { if (ok) { setSheet(null); snack({ text: "QR enviado: le sale en la página de su pedido" }); } };
  /** Pegado sin abrir la ventana: dura menos de 2 minutos, así que sale de una vez. */
  const onQr = (qr: TiktokQr) => {
    if (!tt) return `${QR_IN_CHAT} Pégalo en el pedido de TikTok que lo espera.`;
    const at = stepNow(tt, Date.now());
    if (sheet) return `${QR_IN_CHAT} Pégalo en «Enviar QR».`;
    // En esos pasos el cliente no tiene «Estoy listo»: le vuelve a salir cuando se le pide otro.
    if (!canSendQr(at)) return `${QR_IN_CHAT} ${at === "approved" ? "Primero pulsa «No se abrió nada: pedirle otro QR» y envíalo" : ["code", "code_sent", "open"].includes(at) ? "Primero pulsa Más → «Pedirle otro QR» y envíalo" : "Envíalo"} cuando el cliente toque «Estoy listo».`;
    openSheet("qr");
    if (at !== "qr") void desk.send(qr).then(qrDone); // ya tiene uno: la ventana lo avisa, y pegarlo otra vez ahí lo reemplaza
    return null;
  };
  /** El cliente escribió mal su usuario: se corrige en el pedido y los dos lo ven en el chat. */
  const fixUser = async () => {
    const now = tt?.user ? `@${tt.user}` : "", r = await ask({
      title: "¿Corregir el usuario de TikTok?", confirm: "Corregirlo", check: "El cliente me lo escribió en el chat de este pedido.",
      body: `${now ? `Ahora las monedas van a ${now}. ` : ""}Cargadas en otra cuenta ya no se pueden quitar: cópialo tal como te lo escribió. El cliente verá el cambio en su pedido.`,
      input: { label: "Usuario correcto", placeholder: "@usuario", max: 40, required: true, rows: 1 },
    });
    if (r && await desk.fix(r.text)) snack({ text: "Usuario corregido" });
  };
  /** Con una cuenta ya abierta, antes se cierra. `other`: es la de otra persona, y así se lo decimos para que no la repita. */
  const askAgain = async (other = false) => {
    const inside = !!tt?.inside;
    if ((inside || other) && !(await ask({
      title: other ? "¿Se abrió otra cuenta?" : "¿Pedirle otro QR?", confirm: "Pedirle otro QR", check: inside ? `${CLOSED_TIKTOK}.` : "Cerré la sesión de esa cuenta.",
      body: other ? `No recargues ahí: primero cierra esa sesión en tu ventana de TikTok. Al cliente le decimos en su página que se cambie a ${tt?.user ? `@${tt.user}` : "la cuenta de su pedido"} y toque «Estoy listo» otra vez. Si te dice que escribió mal su usuario, usa «Corregir el usuario» en Más.`
        : "Ya marcaste que entraste a su cuenta. Pídeselo solo si se cerró la sesión y todavía te falta recargar.",
    }))) return;
    await desk.move("again", { ...(other ? { other } : {}), ...(inside ? { closed: true } : {}) });
  };

  // ── Con el pago rechazado, mandó otra captura ──
  const [zoom, setZoom] = useState<ChatMessage | null>(null);
  const [looked, setLooked] = useState(0); // la última que ya abrió: primero se mira, después se decide
  const retried = live.newProof && status === "rechazado";
  const again = useMemo(() => {
    if (!retried) return [];
    const from = messages.findLastIndex((m) => m.kind === "status" && m.status === "rejected");
    return messages.slice(from + 1).filter((m) => m.kind === "image" && m.from === "customer");
  }, [retried, messages]);
  const lastShot = again.at(-1), seenShot = !!lastShot && looked === lastShot.id;
  const openShot = (m: ChatMessage | null) => { if (m) setLooked(m.id); setZoom(m); };

  // ── Imágenes pegadas (Ctrl+V) o arrastradas: a la ventana abierta (entrega, reembolso o QR) o, si no, al mensaje ──
  const canWrite = status !== "cancelado";
  const [dragging, setDragging] = useState(false);
  const routeFiles = (files: File[]) => {
    if (sheet === "deliver" || sheet === "part" || sheet === "refund") { if (!busy) void shots.add(files); }
    else if (sheet === "qr") void desk.take(files).then(qrDone);
    else if (!sheet && canWrite && !document.querySelector("dialog[open]")) composer.current?.addFiles(files);
  };
  const onPasted = useEffectEvent(async (files: File[]) => {
    // Cargando monedas de TikTok, lo que se pega es la captura del saldo: abre la entrega con ella puesta, antes de cerrar la
    // sesión. Un QR sigue su camino: la caja avisa y no lo manda.
    if (!sheet && !busy && tt?.step === "open" && !document.querySelector("dialog[open]") && !(await findTiktokQr(files)).url) { deliver(); void shots.add(files, true); }
    else routeFiles(files);
  });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = imageFiles(e.clipboardData);
      if (!files.length) return;
      e.preventDefault();
      void onPasted(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);
  const dropProps = {
    onDragOver: (e: React.DragEvent) => { if ([...e.dataTransfer.types].includes("Files")) { e.preventDefault(); if (!dragging) setDragging(true); } },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false); },
    onDrop: (e: React.DragEvent) => {
      setDragging(false);
      const files = imageFiles(e.dataTransfer);
      if (files.length) { e.preventDefault(); routeFiles(files); }
    },
  };

  // ── Tamaño ── (por el ancho del chat, no el de la pantalla: a su lado están el menú y la lista)
  const [roomy, setWide] = useState(() => typeof window !== "undefined" && window.innerWidth >= 1280), phone = usePhone(), flat = useFlatPhone();
  // `compact`: angosto y en un celular. En la PC también es angosto con el menú desplegado, pero ahí sobra alto.
  // `inline`: el producto, el estado y el botón caben en la cabecera (en la PC, y con el celular echado, donde lo que falta es alto).
  const wide = roomy && !flat, compact = !wide && phone, inline = !compact || flat, stacked = !wide && !compact; // stacked: PC angosta, con el total en otra línea
  const box = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const size = new ResizeObserver(([e]) => setWide(e.contentRect.width >= WIDE));
    size.observe(el);
    return () => size.disconnect();
  }, []);

  // En el celular, con el teclado abierto casi no queda pantalla: mientras se escribe solo se ven los mensajes y la caja.
  const low = useLowView(), [writing, setWriting] = useState(false), typing = compact && low && writing;
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);
  const onWriting = useCallback((on: boolean) => {
    clearTimeout(leaving.current);
    if (on) setWriting(true); else leaving.current = setTimeout(() => setWriting(false), 150); // pasar un instante por un botón no es dejar de escribir
  }, []);

  const listRef = useRef<HTMLDivElement>(null);
  // Uno que falla cuenta doble: sus botones («Reintentar») ocupan otra línea y tienen que verse.
  const { away, unseen, toBottom } = useChatScroll(listRef, { count: messages.length + out.length + out.filter((m) => m.state === "failed").length, mine: out.length > 0 || messages.at(-1)?.from === "admin", ready: loaded });
  // Una imagen que no carga cambia de alto por su aviso: si se estaba viendo lo último, se sigue viendo.
  const onBroken = useEffectEvent(() => { if (!away) requestAnimationFrame(() => requestAnimationFrame(toBottom)); });
  useEffect(() => {
    const el = listRef.current, h = () => onBroken();
    el?.addEventListener("error", h, true); // no burbujea: se escucha en captura
    return () => el?.removeEventListener("error", h, true);
  }, []);

  // ── Un solo botón principal según el paso; el resto, en «Más» ──
  const plan = clubPlan(order.items, codes);
  const sendCode = withClub && status === "procesando" && club?.choice === "code" && (plan.units > 1 && loaded ? plan.left > 0 : !club.codeSent);
  const main: { label: string; short: string; Icon: LucideIcon; run: () => void; soft?: boolean } | null =
    tt ? null // su botón está en la barra de TikTok
    : unpaid ? { label: "Confirmar pago", short: "Confirmar pago", Icon: ShieldCheck, run: confirmPayment, soft: status === "rechazado" && !seenShot }
    : sendCode ? { label: "Enviar código del Club", short: "Enviar código", Icon: Ticket, run: () => openSheet("club") }
    : mixed ? { label: "Ya lo entregué", short: "Ya lo entregué", Icon: PackageCheck, run: deliver }
    : status === "procesando" ? { label: "Marcar entregado", short: "Marcar entregado", Icon: PackageCheck, run: () => openSheet("deliver"), soft: !needsHands({ ...order, status }, now) } : null; // se compra sola: no hay que hacer nada
  // Ya contestó y este pedido sigue pidiendo algo: ofrecer el siguiente solo tapa la conversación.
  const answered = (!!main || !!tt) && !!done && messages.some((m) => m.id > done.at && (m.from === "customer" || /^(club_|tt_)/.test(m.status ?? "")));
  // Lo entregado por partes: si se deshizo, ya no lo está; y si después se cerró el pedido, no «falta» nada.
  const closed = status === "entregado", stands = !done?.items || closed || done.items.every((id) => order.items.some((i) => i.itemId === id && i.done));
  const wa = waPhone(order.phone);
  const copy = async (text: string, ok: string) => snack(await copyText(text) ? { text: ok } : { text: "El navegador no dejó copiar: selecciónalo y cópialo a mano", ok: false });
  const more: MenuItem[] = [
    ...(sendCode || (tt && tt.step !== "open") ? [{ label: mixed ? "Ya lo entregué" : "Marcar entregado", Icon: PackageCheck, run: deliver }] : []),
    // Pudo aprobar el QR y tocar «Estoy listo» otra vez sin querer.
    ...(tt && ["late", "waiting"].includes(tt.step) ? [{ label: "Se abrió la cuenta del pedido", Icon: LogIn, run: () => void desk.move("open") }] : []),
    ...(tt && (["waiting", "open"].includes(tt.step) || (tt.inside && ["code", "code_sent"].includes(tt.step))) ? [{ label: "Se abrió otra cuenta", Icon: UserX, run: () => void askAgain(true) }] : []),
    ...(tt && loaded ? [{ label: "Corregir el usuario", Icon: UserPen, run: () => void fixUser() }] : []),
    ...(tt && ["qr", "expired", "code", "code_sent", "open"].includes(tt.step) ? [{ label: "Pedirle otro QR", Icon: RotateCw, run: () => void askAgain() }] : []),
    ...(compact && after && loaded ? [live.chat.closed ? { label: "Reabrir el chat", Icon: LockOpen, run: () => void setChatState("open") } : { label: "Cerrar el chat", Icon: Lock, run: () => void setChatState("closed") }] : []),
    ...(sold && !sendCode && (status === "procesando" || status === "entregado") ? [{ label: "Enviar un código del Club", Icon: Ticket, run: () => openSheet("club") }] : []),
    ...(flat ? [{ label: "Ver los datos del pedido", Icon: ClipboardList, run: () => setInfo(true) }] : []),
    { label: "Copiar todo el pedido", Icon: Copy, run: () => void copy(orderInfoText(order, statusOf(status).label), "Pedido copiado") },
    ...(wa ? [{ label: "Escribir por WhatsApp", Icon: MessageCircle, href: `https://wa.me/${wa}` }] : []),
    // Solo copiar: abrirla desde aquí marcaría los mensajes como vistos por el cliente.
    ...(order.trackUrl ? [{ label: "Copiar enlace del pedido", Icon: Link2, run: () => void copy(order.trackUrl!, "Enlace copiado") }] : []),
    ...(["verificar", "procesando", "pendiente"].includes(status) || retried ? [{ label: retried ? "Rechazar también la nueva" : "Rechazar el pago", Icon: XCircle, run: () => openSheet("reject"), danger: true }] : []),
    ...(status !== "reembolsado" && status !== "pendiente" ? [{ label: "Reembolsar", Icon: Undo2, run: () => openSheet("refund"), danger: true }] : []),
  ];
  const mainButton = main && (
    <button type="button" disabled={busy} onClick={main.run} className={`btn btn-sm min-h-11 ${main.soft ? "btn-secondary" : "btn-success"} ${wide ? "lg:min-h-10" : flat ? "flex-shrink-0" : "min-w-0 flex-1 max-[379px]:px-2 max-[379px]:[&>svg]:hidden"}`}>
      {busy && !sheet ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <main.Icon size={17} aria-hidden />} <span className="truncate">{wide ? main.label : main.short}</span>
    </button>
  );

  const name = shownName(order.customerName), total = money(order.total, order.currency), fields = deliveryFields(order);
  const names = real.map((r) => `${r.name}${r.kind === "unknown" ? " (código desconocido)" : ""}`), what = deliveriesOf(order, names), lines = what.flatMap((w) => w.lines);
  const products = lines.map((l) => `${l.name}${l.quantity > 1 ? ` ×${l.quantity}` : ""}`).join(", "), units = lines.reduce((a, l) => a + l.quantity, 0);
  const left = undone(order.items), rest = left.length < order.items.length ? deliveriesOf({ ...order, items: left }, left.map((i) => names[order.items.indexOf(i)])) : what; // sin lo ya entregado
  const auto = <AutoBox order={order} status={status} now={now} onHand={deliver} />;
  const usd = expectedUsd(order, rate);
  const infoBox = <OrderInfo order={order} status={status} real={real} notes={notes} auto={auto} customer={customer} usd={usd} onOpen={onOpen && ((id) => { setInfo(false); onOpen(id); })} />;
  const short = wide ? [] : [autoNote(order, status, now), ...notes.filter((n) => n.act)].filter((n) => n !== null);
  const base = { order, busy, error, onClose: closeSheet, onStatus: setStatus };
  const presence = live.offline ? <span className="flex flex-shrink-0 items-center gap-1 text-xs font-bold text-warn"><WifiOff size={14} aria-hidden /> Reconectando…</span>
    : live.online ? <span title="Está en la página de su pedido" className="flex flex-shrink-0 items-center gap-1.5 text-xs font-bold text-ok"><span aria-hidden className="h-2 w-2 rounded-full bg-[var(--ok)]" /> En la página</span> : null;

  return (
    <div ref={box} className="panel relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden max-lg:rounded-none max-lg:border-0 max-lg:shadow-none" {...dropProps}>
      {/* Cabecera. `sticky` y con fondo: si no, el iPhone difumina el nombre (ver Topbar). z-[15]: su menú «Más» por encima de los
          botones de la lista (10), y por debajo del menú de atajos (20) y de la campana (30). */}
      <header className="sticky top-0 z-[15] flex-shrink-0 border-b border-line bg-card">
        <div className={`flex items-center py-2 ${wide ? "min-h-[60px] gap-2.5 pl-2 pr-2 lg:pl-4 lg:pr-3" : "min-h-14 gap-1 px-1 lg:pl-3"}`}>
          {back && (
            <button type="button" onClick={back.run} aria-label={`Volver a ${back.to}${back.others ? `. ${back.others === 1 ? "Hay otro chat" : `Hay otros ${back.others} chats`} sin leer` : ""}`} className="btn btn-ghost min-h-11 min-w-11 flex-shrink-0 gap-1 px-2 lg:hidden">
              <ArrowLeft size={21} aria-hidden />
              {back.others > 0 && <span aria-hidden className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--ok)] px-1.5 text-xs font-bold tabular-nums text-[var(--card)]">{back.others}</span>}
            </button>
          )}
          {wide && <ProductImage src={real[0]?.img ?? order.items[0]?.img} name="" size={42} className="max-sm:hidden" />}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-[15px] font-bold text-ink">{name}</h2>
              {wide && <RegionTags items={order.items} />}
              {inline && presence}
              {!wide && !flat && !mainButton && <StatusPill status={status} className="ml-auto flex-shrink-0" />}
            </div>
            {/* Qué se entrega y cuántas unidades, siempre a la vista: si falta sitio se corta lo demás. En el celular va entero en la
                franja de abajo y, mientras se escribe (la franja se recoge), aquí. */}
            {inline || (typing && !after) ? (
              <p title={products} className="flex items-center gap-1 text-[13px] text-muted">
                {inline && !stacked && <><b className="flex-shrink-0 font-semibold text-ink">#{order.id}</b> ·</>}
                {lines.length > 1 && <span className="flex-shrink-0 font-semibold text-ink">{units} productos:</span>}
                <span className={`min-w-0 truncate ${lines.length > 1 ? "" : "font-semibold text-ink"}`}>{lines.length > 1 ? products : lines[0]?.name}</span>
                {lines.length === 1 && <Units n={lines[0].quantity} />}
                {stacked ? null : !inline ? presence : <span className="min-w-0 shrink-[9999] truncate">· {total} · {paymentLabel(order.paymentMethod)}</span>}
              </p>
            ) : (
              <p className="flex items-center gap-2 text-[13px] text-muted">
                <span className="min-w-0 truncate"><b className="font-semibold text-ink">#{order.id}</b> · {total} · {paymentLabel(order.paymentMethod)}</span> {presence}
              </p>
            )}
            {stacked && <p className="truncate text-[13px] text-muted"><b className="font-semibold text-ink">#{order.id}</b> · {total} · {paymentLabel(order.paymentMethod)}</p>}
          </div>
          {(wide || flat) && <StatusPill status={status} className="flex-shrink-0" />}
          {(wide || flat) && mainButton}
          <MoreMenu items={more} disabled={busy || !!desk.busy} label={wide ? "Más" : ""} />
        </div>
        {!wide && !flat && mainButton && !typing && (
          <div className="flex items-center gap-2 px-3 pb-2">
            <StatusPill status={status} className="flex-shrink-0" />
            {mainButton}
          </div>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Lo que va encima de los mensajes se recoge mientras se escribe. Solo se oculta: el código de TikTok ya cargado sigue ahí. */}
          <div className={typing ? "hidden" : "contents"}>
            {after && loaded && (!compact || live.chat.problem) && <ChatStateBar closed={live.chat.closed} problem={live.chat.problem} reopened={live.chat.state === "open"} refunded={status === "reembolsado"} busy={busy} onSet={setChatState} />}
            <div className="flex max-h-[42%] flex-shrink-0 flex-col"><WarningBar list={warnings} narrow={!wide} phone={compact} onOpen={onOpen} /></div>
            {!wide && (!flat || short.length > 0) && (
              <div className="flex-shrink-0 border-b border-line px-3 py-1">
                {short.slice(0, 2).map((n) => <button key={n.id} type="button" onClick={() => setInfo(true)} className="my-1 block w-full text-left"><Note note={n} compact /></button>)}
                {!flat && <button type="button" onClick={() => setInfo(true)} aria-haspopup="dialog" className="flex min-h-11 w-full items-center gap-3 text-left text-[13px] leading-snug">
                  <span className="min-w-0 flex-1">
                    {/* Mientras falte entregar se ven todos los productos con sus unidades; después, en el celular, basta con reconocerlo. */}
                    <span className={`break-words font-bold text-ink ${after && compact ? "line-clamp-1" : `line-clamp-4 ${WHOLE}`}`}><Products lines={lines} /></span>
                    {!(after && compact) && (fields.length > 0 || order.items.some((i) => fnRegion(i.slug))) && (
                      <span className="mt-0.5 flex items-center gap-2"><RegionTags items={order.items} />
                        {fields.length > 0 && <span className="min-w-0 truncate font-semibold text-muted">{fields.map((f) => f.value).join(" · ")}</span>}
                      </span>
                    )}
                  </span>
                  <span className="flex flex-shrink-0 items-center gap-1 font-bold text-primary">Ver datos <ArrowRight size={16} aria-hidden /></span>
                </button>}
              </div>
            )}
            {tt && loaded && <TiktokBar dbId={order.dbId} t={tt} wrote={wroteAfter(messages, tt.id)} sent={lastTt("tt_qr") > lastTt("processing", "tt_again", "tt_other")} late={now > ttReadyAt + TIKTOK_READY_SECONDS * 1000} online={live.online} desk={sheet === "qr" ? { ...desk, error: null } : desk} busy={busy} onQr={() => openSheet("qr")} onOther={() => askAgain(true)} onWrite={(id) => composer.current?.use(id)} onDeliver={deliver} />}
            {lastShot && <NewProofBar count={again.length} seen={seenShot} busy={busy} onSee={() => openShot(lastShot)} onReview={() => void setStatus("verificar")} onReject={() => openSheet("reject")} />}
          </div>
          {error && !sheet && <div className="flex-shrink-0 border-b border-line bg-danger-soft px-4 py-2.5"><ErrorLine>{error}</ErrorLine></div>}
          {done && !answered && stands && !typing && <DoneBar narrow={compact} what={closed && (done.items || done.paid) ? DONE.entregado : done.what} strong={!main && !(tt && tiktokTurn(tt.step))} next={next ?? null} now={now} onOpen={onOpen} onClose={() => setDone(null)} />}

          {/* Mensajes */}
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div ref={listRef} role="log" aria-label={`Conversación con ${name}`} tabIndex={0} className="@container/msgs min-h-0 flex-1 overflow-y-auto overscroll-contain bg-page px-3 pb-4 pt-1 lg:px-4">
              {!loaded ? <LoadingMessages offline={live.offline} />
                : messages.length + out.length === 0
                  ? <p className="flex h-full items-center justify-center text-center text-sm text-muted">Aún no hay mensajes en este pedido.</p>
                  : <Messages messages={messages} out={out} dbId={order.dbId} seenByCustomer={live.seenByCustomer} total={isKnownMethod(order.paymentMethod) ? `${total} por ${paymentLabel(order.paymentMethod)}` : total} guard={guard} zoom={zoom} onZoom={openShot} onRetry={draft.retry} onDiscard={draft.discard} />}
              {compact && after && loaded && !live.chat.problem && <ChatStateNote closed={live.chat.closed} reopened={live.chat.state === "open"} refunded={status === "reembolsado"} />}
            </div>
            <ToBottom narrow={compact} away={away} unseen={unseen} onClick={toBottom} />
          </div>

          {canWrite
            ? <Composer ref={composer} draft={draft} groups={groups} closed={!!live.chat.closed && after} wide={wide} compact={compact} typing={typing} flat={flat} onWriting={onWriting} toMessage={toMessage} hold={hold} onQr={onQr} />
            : <p className="flex flex-shrink-0 items-center justify-center gap-2 border-t border-line px-4 pb-[max(0.875rem,var(--safe-b))] pt-3.5 text-[13px] font-semibold text-muted"><Ban size={16} aria-hidden /> Pedido cancelado: aquí ya no se puede escribir.</p>}
        </div>

        {/* Pantallas anchas: los datos siempre a la vista, sin quitarle alto a los mensajes. */}
        {wide && <aside aria-label="Datos del pedido" className="w-[304px] flex-shrink-0 overflow-y-auto overscroll-contain border-l border-line px-4 py-4 2xl:w-[380px]">{infoBox}</aside>}
      </div>

      {dragging && !sheet && (
        <div className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-surface/90">
          <p className="flex items-center gap-2 text-base font-bold text-primary"><ImagePlus size={22} aria-hidden /> Suelta las imágenes para enviarlas</p>
        </div>
      )}

      <Dialog open={info && !wide} onClose={() => setInfo(false)} title={`Datos del pedido #${order.id}`} variant="sheet" closeOnBack>{info && infoBox}</Dialog>

      {sheet === "confirm" && <ConfirmSheet {...base} warnings={check(true)} auto={autoText} autoOk={autoValid(order) > 0} what={what} onOpen={onOpen && ((id) => { setSheet(null); onOpen(id); })} />}
      {(sheet === "deliver" || sheet === "part") && <DeliverSheet key={sheet} {...base} what={rest} shots={shots} wide={wide} dragging={dragging} linkSent={linkSent}
        pieces={sheet === "part" ? pieces : undefined} clubByCode={clubGoesByCode(order.items.map((i) => i.slug ?? ""), club?.choice ?? order.clubChoice)}
        gone={new Set((order.auto ?? []).flatMap((r) => (noTimeLeft(r, now) || noSlotInTime(r) ? [r.item] : [])))} onPart={handPart} onAll={() => setSheet("deliver")} byCode={left.every((i) => i.slug === CLUB_CODE_PRODUCT) && club?.choice !== "access" && !!(club?.codeSent || codes.length)} warnings={toDeliver} onOpen={onOpen && ((id) => { setSheet(null); onOpen(id); })}
        clubWarning={withClub && club?.choice === "access" && (club.codeSent || codes.length) ? `Le enviaste ${codes.length ? `el código ${codes.join(", ")}` : "un código"} y pidió que lo actives con su cuenta. Si lo activaste tú, anula ese código en kidstoreperu.net: todavía sirve.` : null} />}
      {sheet === "refund" && <RefundSheet {...base} shots={shots} wide={wide} dragging={dragging} codes={codes} linkSent={linkSent} entered={!!tt?.inside} />}
      {sheet === "reject" && <RejectSheet {...base} entered={!!tt?.inside} initial={order.proofSeenIn?.length ? "Comprobante repetido o de otro pedido" : ""} />}
      {sheet === "qr" && <QrSheet order={order} t={tt} online={live.online} desk={desk} dragging={dragging} onClose={closeSheet} onTake={(files) => void desk.take(files).then(qrDone)} onRetry={() => void desk.retry().then(qrDone)} />}
      {sheet === "club" && <ClubSheet order={order} status={status} club={club} codes={codes} warnings={toDeliver.filter((w) => w.tone === "danger")} busy={busy} setBusy={setBusy} onOpen={onOpen && ((id) => { setSheet(null); onOpen(id); })} onClose={closeSheet} onSent={(r) => { if (!r.left) setSheet(null); onCode(r); }} onLost={() => setDoubt("entregado")} />}
    </div>
  );
}

/** Primera carga: huecos con la forma de una conversación. */
function LoadingMessages({ offline }: { offline: boolean }) {
  return (
    <div role="status" className="space-y-3 pt-4">
      <p className={offline ? "text-center text-[13px] font-semibold text-warn" : "sr-only"}>{offline ? "El servidor no responde. Se vuelve a intentar solo…" : "Cargando la conversación…"}</p>
      {[["60%", 150], ["70%", 64], ["45%", 44], ["62%", 64]].map(([w, h], i) => (
        <div key={i} aria-hidden className={`animate-pulse rounded-2xl border border-line-soft bg-card ${i % 2 ? "ml-auto" : ""}`} style={{ width: w, height: h }} />
      ))}
    </div>
  );
}

/** Le rechazaste el pago y mandó otra captura: verla y decidir, sin buscarla en la conversación. */
function NewProofBar({ count, seen, busy, onSee, onReview, onReject }: { count: number; seen: boolean; busy: boolean; onSee: () => void; onReview: () => void; onReject: () => void }) {
  return (
    <section aria-label="Nueva captura del pago" className="flex flex-shrink-0 flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line bg-warn-soft px-3 py-2.5 text-[13px] lg:px-4">
      <Camera size={18} aria-hidden className="flex-shrink-0 text-warn max-sm:hidden" />
      <p className="min-w-[200px] flex-1 leading-snug text-muted"><b className="block text-ink">{count === 1 ? "Mandó otra captura" : `Mandó ${count} capturas más`}</b>
        Si el dinero ya está en tu cuenta, confirma el pago. Si aún no lo ves, déjalo por verificar.</p>
      <div className="flex gap-2 max-sm:w-full">
        {/* Primero se mira; ya vista, se decide (la imagen sigue ahí abajo, en el chat). */}
        {seen ? <button type="button" disabled={busy} onClick={onReject} className="btn btn-danger-soft btn-sm min-h-11 max-sm:flex-1 lg:min-h-10">Rechazarla</button>
          : <button type="button" onClick={onSee} className="btn btn-primary btn-sm min-h-11 max-sm:flex-1 lg:min-h-10">{count === 1 ? "Ver la captura" : "Ver la última"}</button>}
        <button type="button" disabled={busy} onClick={onReview} className="btn btn-secondary btn-sm min-h-11 max-sm:flex-1 lg:min-h-10">{busy ? "Guardando…" : "Dejar por verificar"}</button>
      </div>
    </section>
  );
}

interface ChatState { closed: null | "cancelled" | "admin" | "received" | "timeout"; reopened: boolean; refunded: boolean }
const stateText = ({ closed, reopened, refunded }: ChatState) =>
  closed ? `Chat cerrado para el cliente: ${closed === "received" ? "confirmó que lo recibió" : closed === "timeout" ? `pasaron 48 h desde ${refunded ? "el reembolso" : "la entrega"}` : "lo cerraste tú"}`
  : reopened ? "Chat abierto: lo reabriste"
  : refunded ? "Chat abierto: se cierra solo a las 48 h del reembolso" : "Chat abierto: se cierra cuando confirme que lo recibió o a las 48 h";

/** En el celular va al final de los mensajes, sin ocupar un sitio fijo (cerrarlo o reabrirlo está en «Más»). */
function ChatStateNote(s: ChatState) {
  const Icon = s.closed ? Lock : LockOpen;
  return <p className="mx-auto mt-4 flex max-w-[92%] items-start justify-center gap-1.5 text-center text-xs leading-snug text-subtle"><Icon size={13} aria-hidden className="mt-px flex-shrink-0" /> <span>{stateText(s)}</span></p>;
}

function ChatStateBar({ problem, busy, onSet, ...s }: ChatState & { problem: boolean; busy: boolean; onSet: (s: "open" | "closed") => void }) {
  const { closed } = s, Icon = problem ? MessageCircleWarning : closed ? Lock : LockOpen;
  const text = problem ? "Avisó de un problema: el chat sigue abierto" : stateText(s);
  return (
    <div className={`flex flex-shrink-0 items-center gap-2 border-b border-line px-3 py-1.5 text-[13px] lg:px-4 ${problem ? "bg-danger-soft font-bold text-danger" : "text-muted"}`}>
      <Icon size={16} aria-hidden className="flex-shrink-0" /> <span className="min-w-0 flex-1 leading-snug">{text}</span>
      <button type="button" disabled={busy} onClick={() => onSet(closed ? "open" : "closed")} className="btn btn-secondary btn-sm min-h-10 flex-shrink-0 px-3 lg:min-h-8">
        {problem && <CheckCheck size={16} aria-hidden />} {closed ? "Reabrir" : problem ? "Resuelto: cerrar" : "Cerrar chat"}
      </button>
    </div>
  );
}

/** Después de resolver uno, el siguiente por atender está a un toque (o Alt+N). */
function DoneBar({ narrow, what, strong, next, now, onOpen, onClose }: {
  /** En una sola línea, y si no hay a quién atender se va sola. */
  narrow: boolean;
  what: string;
  /** Este pedido ya no pide nada: el siguiente es el botón principal. */
  strong: boolean;
  next: NextChat | null; now: number; onOpen?: (dbId: string) => void; onClose: () => void;
}) {
  const close = useEffectEvent(onClose), alone = narrow && !next;
  useEffect(() => {
    if (!alone) return;
    const t = setTimeout(() => close(), 5_000);
    return () => clearTimeout(t);
  }, [alone]);
  if (narrow) return (
    <div role="status" className="flex min-h-11 flex-shrink-0 items-center gap-2 border-b border-line bg-ok-soft pl-3 text-[13px] text-ink">
      <CheckCheck size={17} aria-hidden className="flex-shrink-0 text-ok" />
      <p className="min-w-0 flex-1 truncate"><b>{what}</b> <span className="text-muted">{next ? `· Sigue #${next.order.id}` : "· Nadie más espera"}</span></p>
      {next && onOpen && <button type="button" onClick={() => onOpen(next.order.dbId)} aria-label={`Atender el siguiente: pedido #${next.order.id}, ${next.why}`} className="flex min-h-11 flex-shrink-0 items-center gap-1 px-1 font-bold text-primary">Atender <ArrowRight size={16} aria-hidden /></button>}
      <button type="button" onClick={onClose} aria-label="Quitar este aviso" className="flex h-11 w-11 flex-shrink-0 items-center justify-center text-muted"><X size={17} aria-hidden /></button>
    </div>
  );
  return (
    <div role="status" className="flex flex-shrink-0 items-center gap-3 border-b border-line bg-ok-soft px-3 py-2 text-[13px] text-ink lg:px-4">
      <CheckCheck size={18} aria-hidden className="flex-shrink-0 text-ok" />
      <p className="min-w-0 flex-1 leading-snug"><b className="block">{what}</b>
        <span className="block truncate text-muted">{next ? <>Sigue #{next.order.id} · {next.why} · {waited(next.since, now)}</> : "No queda nadie esperando."}</span></p>
      {next && onOpen
        ? <button type="button" onClick={() => onOpen(next.order.dbId)} title="También con Alt+N" aria-label={`Atender el siguiente: pedido #${next.order.id}`} className={`btn btn-sm min-h-11 flex-shrink-0 lg:min-h-9 ${strong ? "btn-primary" : "btn-secondary"}`}><span>Atender<span className="max-sm:hidden"> siguiente</span></span> <ArrowRight size={16} aria-hidden /></button>
        : <button type="button" onClick={onClose} className="btn btn-ghost btn-sm min-h-10 lg:min-h-9">Entendido</button>}
    </div>
  );
}

interface MenuItem { label: string; Icon: LucideIcon; run?: () => void; href?: string; danger?: boolean }
function MoreMenu({ items, disabled, label }: { items: MenuItem[]; disabled: boolean; label: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const out = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.stopPropagation(); setOpen(false); button.current?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const all = [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])], at = all.indexOf(document.activeElement as HTMLElement);
    all[(at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
  };
  const cls = (danger?: boolean) => `flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left text-sm font-semibold hover:bg-card-hover focus-visible:bg-card-hover lg:min-h-10 ${danger ? "text-danger" : "text-ink"}`;
  const inside = ({ Icon, label: text }: MenuItem): ReactNode => <><Icon size={18} aria-hidden className="flex-shrink-0" /> {text}</>;
  return (
    <div ref={root} className="relative flex-shrink-0" onKeyDown={onKey}>
      <button ref={button} type="button" disabled={disabled} onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={label ? undefined : "Más acciones"}
        className={label ? "btn btn-secondary btn-sm min-h-11 px-3 lg:min-h-10" : "btn btn-ghost btn-icon"}>
        {label ? <>{label} <ChevronDown size={16} aria-hidden /></> : <MoreHorizontal size={22} aria-hidden />}
      </button>
      {open && (
        <div role="menu" aria-label="Más acciones" className="absolute right-0 top-full z-40 mt-1.5 max-h-[calc(var(--ks-seen,100dvh)-72px)] w-64 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface p-1.5 shadow-float">
          {items.map((i, n) => (
            <div key={i.label} className={i.danger && !items[n - 1]?.danger ? "mt-1 border-t border-line-soft pt-1" : ""}>
              {i.href
                ? <a role="menuitem" href={i.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={cls()}>{inside(i)}</a>
                : <button type="button" role="menuitem" onClick={() => { setOpen(false); button.current?.focus(); i.run?.(); }} className={cls(i.danger)}>{inside(i)}</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
