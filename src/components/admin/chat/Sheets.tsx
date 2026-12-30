"use client";
// Ventanas para lo que cambia el pedido: confirmar el pago, entregar, reembolsar, rechazar y enviar el código del Club.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ClipboardPaste, CreditCard, Gift, Hourglass, ImageUp, Loader2, LogOut, PackageCheck, QrCode, RotateCw, ShieldCheck, Ticket, TriangleAlert, Undo2, UserCheck, UserX, XCircle } from "lucide-react";
import { ClubCard } from "@/components/orders/chat/CodeCards";
import Dialog from "@/components/ui/Dialog";
import { parseActivationLink } from "@/lib/activationLink";
import { isGiftRow, undone, type Part } from "@/lib/autoOrders";
import { clubPlan, type ClubState, parseClubCode } from "@/lib/club";
import { parseAmount } from "@/lib/complaints";
import { newClientId } from "@/lib/orderChat";
import { CLUB_CODE_PRODUCT } from "@/lib/paymentProof";
import { lookGifts, stopGifts } from "../giftActions";
import type { HandOpts } from "../handOver";
import { differentAccounts, isKnownMethod, itemDetailsLine, limaDateTime, money, paymentLabel } from "../orderFields";
import { hasDanger, type OrderWarning } from "../priceCheck";
import { CopyButton, ErrorLine, Note } from "./bits";
import { isLinkOrder } from "./notes";
import { Units, What } from "./Products";
import { ShotPicker } from "./shots";
import { CODE_USED, MAX_SHOTS, postMessage, readShots, type Sent, type Shot } from "./store";
import { canSendQr, clock, CLOSE_TIKTOK, CLOSED_TIKTOK, isTiktok, leftNow, QR_IN_CHAT, SAW_MONEY, stepNow, TIKTOK_TAG, type TiktokLive, tiktokUserOf } from "./tiktok";
import { readTiktokQr } from "./tiktokSend";
import { REFUND_REASONS, refunded, REJECT_REASONS, TIKTOK_REFUND, UNPAID, type ChatOrder, type StatusOpts } from "./types";
import { type TiktokDesk, useNow } from "./useTiktok";
import { WarningList } from "./Warnings";
import type { Delivery } from "./what";

/** part: «Ya lo entregué», lo que va a mano en un pedido que además lleva algo que sale solo. */
export type SheetKind = "confirm" | "deliver" | "part" | "refund" | "reject" | "club" | "qr";

/** Capturas de la ventana abierta. Se comparten con el chat para que Ctrl+V y arrastrar lleguen aquí. */
export function useShots() {
  const [shots, setShots] = useState<Shot[]>([]);
  const [error, setError] = useState("");
  return {
    shots, error, setError,
    reset: () => { setShots([]); setError(""); },
    remove: (id: number) => setShots((p) => p.filter((s) => s.id !== id)),
    /** `fresh`: la ventana se acaba de abrir, sin ninguna. */
    add: async (files: File[], fresh = false) => {
      // Como en el mensaje (Composer): el QR para entrar a TikTok no se manda, tampoco como captura de la entrega.
      const send: File[] = [];
      for (const f of files) if (!(await readTiktokQr(f)).url) send.push(f);
      const { shots: add, error: e } = await readShots(send, MAX_SHOTS - (fresh ? 0 : shots.length));
      setShots((prev) => [...prev, ...add].slice(0, MAX_SHOTS));
      setError(send.length < files.length ? QR_IN_CHAT : e);
    },
  };
}
export type ShotsState = ReturnType<typeof useShots>;

interface Base {
  order: ChatOrder;
  busy: boolean;
  error: string;
  onClose: () => void;
  /** Cambia el estado y, si sale bien, cierra la ventana. */
  onStatus: (ui: string, opts?: StatusOpts) => void;
}

function Shell({ title, busy, onClose, children, main, dirty = false, small = false, focus }: {
  /** `small`: poco contenido, no ocupa toda la pantalla del celular. */
  small?: boolean; title: string; busy: boolean; onClose: () => void; children: ReactNode; main: ReactNode; dirty?: boolean; focus?: React.RefObject<HTMLElement | null>;
}) {
  // La ventana se quita de golpe al cerrar: el foco vuelve a mano al botón que la abrió.
  const [from] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => () => { if (from?.isConnected) from.focus({ preventScroll: true }); }, [from]);
  return (
    <Dialog open onClose={() => { if (!busy) onClose(); }} title={title} variant={small ? "center" : "sheet"} width={540} keepOnOutside={dirty || busy} closeOnBack initialFocus={focus}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" disabled={busy} onClick={onClose} className="btn btn-secondary">Cancelar</button>
          {main}
        </div>
      )}>
      <div className="space-y-5 text-sm leading-relaxed text-muted [&_b]:text-ink">{children}</div>
    </Dialog>
  );
}
const Busy = ({ on, Icon }: { on: boolean; Icon: typeof ShieldCheck }) => (on ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Icon size={18} aria-hidden />);

/** Casilla que hay que marcar para seguir. */
function MustCheck({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line-strong bg-card p-3 text-sm font-semibold text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
      <span>{children}</span>
    </label>
  );
}

/** Lo que no cuadra, al entregar: con algo rojo hay que marcar la casilla. */
function Doubts({ list, checked, onCheck, onOpen }: { list: OrderWarning[]; checked: boolean; onCheck: (v: boolean) => void; onOpen?: (dbId: string) => void }) {
  if (!list.length) return null;
  const red = hasDanger(list);
  return (
    <section className={`space-y-3 rounded-xl p-3.5 ${red ? "bg-danger-soft" : "bg-warn-soft"}`}>
      <h3 className="text-sm font-bold text-ink">{red ? "Antes de entregar: esto no cuadra" : "Antes de entregar, revisa"}</h3>
      <WarningList list={list} onOpen={onOpen} />
      {red && <MustCheck checked={checked} onChange={onCheck}>Ya lo revisé y quiero entregarlo igual.</MustCheck>}
    </section>
  );
}

/** Antes de confirmar un pago: solo sale si algo no cuadra, si se va a comprar algo solo o en TikTok (no se puede deshacer). */
export function ConfirmSheet({ order, busy, error, onClose, onStatus, warnings, auto, autoOk, what, onOpen }: Base & {
  warnings: OrderWarning[];
  /** Compra automática: qué se comprará y para quién. */
  auto: string; autoOk: boolean;
  /** Lo que hay que entregar y a quién: nombre del catálogo y datos de la cuenta. */
  what: Delivery[];
  onOpen?: (dbId: string) => void;
}) {
  const red = hasDanger(warnings), n = warnings.filter((w) => w.tone === "danger").length;
  const [checked, setChecked] = useState(false), [saw, setSaw] = useState(false);
  const tiktok = isTiktok(order), hold = (red && !checked) || (tiktok && !saw);
  return (
    <Shell title={`${red ? "Revisa el pago" : "Confirmar el pago"} · #${order.id}`} small busy={busy} onClose={onClose}
      main={(
        <button type="button" disabled={busy || hold} onClick={() => onStatus("procesando")} className={`btn ${red ? "btn-danger" : "btn-success"}`}>
          <Busy on={busy} Icon={ShieldCheck} /> {busy ? "Confirmando…" : hold ? "Marca la casilla para seguir" : red ? "Confirmar de todos modos" : "Confirmar pago"}
        </button>
      )}>
      {!auto && <What list={what} />}
      <p>Confírmalo solo si ya viste <b>{money(order.total, order.currency)}</b> en tu cuenta{isKnownMethod(order.paymentMethod) ? ` de ${paymentLabel(order.paymentMethod)}` : ""}. La captura sola no basta: se puede editar.</p>
      {warnings.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-bold text-ink">{red ? (n === 1 ? "Esto no cuadra" : `${n} cosas no cuadran`) : "Por revisar"}</h3>
          <WarningList list={warnings} onOpen={onOpen} />
        </section>
      )}
      {auto && <p className={`whitespace-pre-line break-words rounded-xl px-3.5 py-3 text-[13px] text-ink ${autoOk ? "bg-info-soft" : "bg-warn-soft"}`}>{auto}</p>}
      {red && <MustCheck checked={checked} onChange={setChecked}>Ya lo revisé con el cliente o con mi cuenta y quiero confirmarlo igual.</MustCheck>}
      {tiktok && <MustCheck checked={saw} onChange={setSaw}>{SAW_MONEY}. <span className="font-normal text-muted">Las monedas cargadas no se pueden quitar.</span></MustCheck>}
      {error && <ErrorLine>{error}</ErrorLine>}
    </Shell>
  );
}

/** Un producto del pedido en «Ya lo entregué», con el nombre del catálogo. */
export type HandPiece = Part<ChatOrder["items"][number]>;

/** Qué ya se entregó a mano: lo que sale solo se ve, pero no se puede marcar. */
function Pieces({ list, picked, onPick, disabled, club, gone }: { list: HandPiece[]; picked: ReadonlySet<number>; onPick: (id: number, on: boolean) => void; disabled: boolean; club: boolean; gone?: ReadonlySet<number> }) {
  const own = differentAccounts(list.map((p) => p.item));
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 text-sm font-bold text-ink">¿Qué ya le entregaste?</legend>
      {list.map(({ item, state }) => {
        const name = <span className="flex min-w-0 items-start gap-2 font-bold text-ink"><span className="min-w-0 break-words">{item.name}</span><Units n={item.quantity} /></span>;
        if (state === "auto") return (
          <div key={item.itemId} className="flex min-h-11 items-start gap-3 rounded-xl bg-sunken p-3 text-sm">
            <Hourglass size={20} aria-hidden className="mt-px flex-shrink-0 text-subtle" />
            <span className="min-w-0">{name}<span className="block text-[13px]">{gone?.has(item.itemId!) ? "Ya no llega a tiempo: ofrécele otro o devuélvele su dinero." : "Sale solo: no hay que marcarlo."}</span></span>
          </div>
        );
        const to = own ? itemDetailsLine(item) : "", hint = state === "stuck" ? "No salió solo: márcalo si ya se lo diste tú." : club && item.slug === CLUB_CODE_PRODUCT ? "Se marca solo al enviarle su código." : "";
        return (
          <label key={item.itemId} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line-strong bg-card p-3 text-sm">
            <input type="checkbox" checked={picked.has(item.itemId!)} onChange={(e) => onPick(item.itemId!, e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
            <span className="min-w-0">{name}{to && <span className="block text-[13px] font-semibold [overflow-wrap:anywhere]">{to}</span>}{hint && <span className="block text-[13px]">{hint}</span>}</span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** Entregar todo el pedido o, con `pieces`, solo lo que va a mano (el resto sale solo). */
export function DeliverSheet({ order, busy, error, onClose, onStatus, what, shots, wide, dragging, linkSent, byCode, clubWarning, warnings, onOpen, pieces, clubByCode = false, gone, onPart, onAll }: Base & {
  what: Delivery[];
  /** Lo que no cuadra en el pedido (priceCheck → deliveryWarnings). */
  warnings: OrderWarning[]; onOpen?: (dbId: string) => void;
  shots: ShotsState; wide: boolean; dragging: boolean; linkSent: boolean; clubWarning: string | null;
  /** Solo lleva el Club y ya tiene su código: no hay nada que fotografiar. */
  byCode: boolean;
  /** «Ya lo entregué»: lo que falta del pedido, pieza por pieza. */
  pieces?: HandPiece[];
  /** El Club de este pedido va con código (o aún no elige): no se marca de entrada. */
  clubByCode?: boolean;
  /** Regalos en cola que ya no llegan a tiempo (por su línea del pedido). */
  gone?: ReadonlySet<number>;
  onPart?: (items: number[], o: HandOpts) => void;
  /** Ya le entregó también lo que salía solo: pasa a la entrega completa, con las mismas capturas. */
  onAll?: () => void;
}) {
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set(pieces?.flatMap((p) => (p.state === "hand" && !(clubByCode && p.item.slug === CLUB_CODE_PRODUCT) ? [p.item.itemId!] : []))));
  // Mientras tanto otra persona pudo marcarlo, o salir solo: cuenta lo que sigue faltando.
  const now = pieces ? pieces.flatMap((p) => (p.state !== "auto" && picked.has(p.item.itemId!) ? [p.item] : [])) : undone(order.items), none = !now.length, waits = !!pieces?.some((p) => p.state === "auto");
  const isLink = !none && isLinkOrder({ items: now }), club = clubWarning && now.some((i) => i.slug === CLUB_CODE_PRODUCT) ? clubWarning : null;
  const [input, setInput] = useState("");
  const link = parseActivationLink(input), bad = !!input.trim() && !link, n = shots.shots.length, id = useId();
  const withShots = n === 1 ? "1 captura" : `${n} capturas`;
  const [checked, setChecked] = useState(false), tiktok = isTiktok({ items: now }), user = tiktokUserOf(order);
  const [closed, setClosed] = useState({ account: false, card: false, session: false }), tick = (k: keyof typeof closed) => (v: boolean) => setClosed((c) => ({ ...c, [k]: v }));
  const left = tiktok ? Object.values(closed).filter((v) => !v).length : 0, hold = (hasDanger(warnings) && !checked) || left > 0;
  const picker = <ShotPicker shots={shots.shots} onAdd={shots.add} onRemove={shots.remove} disabled={busy} dragging={dragging} wide={wide} mainLabel="En la reseña" hint="Subir capturas de la entrega" />;
  return (
    <Shell title={pieces ? `Ya lo entregué · #${order.id}` : `Entregar el pedido #${order.id}`} busy={busy} onClose={onClose} dirty={n > 0 || !!input.trim()}
      main={(
        <button type="button" disabled={busy || none || hold || (isLink && (input.trim() ? !link : !linkSent))}
          onClick={() => {
            const o = { images: shots.shots.map((s) => ({ data: s.data })), link: (isLink && link) || undefined, ...(tiktok ? { tiktok: closed } : {}) };
            if (pieces) onPart?.(now.map((i) => i.itemId!), o); else onStatus("entregado", o);
          }} className={`btn ${hasDanger(warnings) ? "btn-danger" : "btn-success"}`}>
          <Busy on={busy} Icon={PackageCheck} />
          {busy ? (n ? `Subiendo ${n === 1 ? "la captura" : withShots}…` : "Entregando…")
            : none ? "Marca qué entregaste"
            : isLink && link && !hold ? (n ? `Entregar con el link y ${withShots}` : "Entregar con el link")
            : isLink && !linkSent ? "Pega el link para entregar"
            : hold ? (left > 1 ? "Marca las casillas para entregar" : "Marca la casilla para entregar")
            : pieces ? (n ? `Marcar entregado con ${withShots}` : "Marcar entregado sin captura")
            : n ? `Entregar con ${withShots}` : "Entregar sin captura"}
        </button>
      )}>
      {pieces ? <Pieces list={pieces} picked={picked} disabled={busy} club={clubByCode} gone={gone} onPick={(id, on) => setPicked((p) => { const s = new Set(p); if (on) s.add(id); else s.delete(id); return s; })} /> : <What list={what} />}
      {pieces && <p>Le avisamos al cliente de lo que ya tiene. {pieces.some((p) => p.state === "auto" && gone?.has(p.item.itemId!)) ? <>El pedido <b>sigue en curso</b>: lleva un regalo que ya no llega a tiempo y te toca resolverlo.</>
        : waits ? <>El pedido <b>sigue en curso</b> y pasa solo a Entregado cuando salga lo que falta.</> : <>Si algo queda sin marcar, el pedido <b>sigue por entregar</b>.</>}</p>}
      <Doubts list={warnings} checked={checked} onCheck={setChecked} onOpen={onOpen} />
      {byCode ? <p>Ya tiene su <b>código del Club</b> en el chat. Al marcarlo Entregado le llega el aviso para canjearlo; la captura es opcional.</p>
        : isLink ? <p>Pega el <b>link de activación</b> del Nitro. Las capturas son opcionales; si subes alguna, que no se vean correos ni datos de su cuenta.</p>
        : tiktok ? <p>Primero, <b>con la cuenta todavía abierta</b>, haz una captura donde se vean <b>{user ? `@${user}` : "el @ de la cuenta"}</b> y <b>su saldo de monedas</b>: es tu prueba de la recarga. El cliente la verá en el chat y puede ir en su reseña pública: <b>que no se vea tu tarjeta ni sus mensajes</b>. Después quita tu tarjeta y cierra la sesión.</p>
        : <p>Sube las capturas de la entrega (el saldo, la recarga hecha…). El cliente las verá en el chat y la primera puede ir en su reseña pública: <b>que no se vean correos ni datos de su cuenta</b>.</p>}
      {tiktok && picker}
      {tiktok && (
        <section className="space-y-2">
          <h3 className="text-sm font-bold text-ink">Antes de entregar, confirma</h3>
          <MustCheck checked={closed.account} onChange={tick("account")}><UserCheck size={16} aria-hidden className="mr-1.5 inline text-subtle" />La cuenta que se abrió es <span className="[overflow-wrap:anywhere]" translate="no">{user ? `@${user}` : "la del pedido"}</span></MustCheck>
          <MustCheck checked={closed.card} onChange={tick("card")}><CreditCard size={16} aria-hidden className="mr-1.5 inline text-subtle" />Quité mi tarjeta de esa cuenta</MustCheck>
          <MustCheck checked={closed.session} onChange={tick("session")}><LogOut size={16} aria-hidden className="mr-1.5 inline text-subtle" />Cerré la sesión de TikTok</MustCheck>
        </section>
      )}
      {club && <Note note={{ id: "club", tone: "warn", Icon: TriangleAlert, text: club }} />}
      {isLink && (
        <div>
          <label htmlFor={id} className="field-label">Link de activación del Nitro {linkSent && <span className="font-normal text-subtle">(ya lo enviaste en el chat: opcional)</span>}</label>
          <input id={id} type="url" inputMode="url" autoComplete="off" spellCheck={false} disabled={busy} value={input} maxLength={600} placeholder="https://…"
            onChange={(e) => setInput(e.target.value)} aria-invalid={bad} aria-describedby={`${id}-h`} className="field font-mono" />
          {bad ? <p id={`${id}-h`} className="field-error">Ese link no es válido: pega el enlace completo (empieza con https://).</p>
            : <p id={`${id}-h`} className="field-help">Al cliente le llega con el botón «Activar mi Nitro» y los pasos (inicia sesión y agrega un método de pago activo: Discord cobra 0.99 US$ y los reembolsa de inmediato). El link vale 24 horas.</p>}
        </div>
      )}
      {!tiktok && picker}
      {pieces && onAll && waits && <p className="text-[13px]">¿También le diste a mano lo que sale solo? <button type="button" disabled={busy} onClick={onAll} className="min-h-10 font-bold text-primary underline underline-offset-2 lg:min-h-8">Entregar el pedido completo</button></p>}
      {(error || shots.error) && <ErrorLine>{error || shots.error}</ErrorLine>}
    </Shell>
  );
}

const Reasons = ({ list, value, onPick, disabled }: { list: string[]; value: string; onPick: (r: string) => void; disabled: boolean }) => (
  <div className="flex flex-wrap gap-2">
    {list.map((r) => (
      <button key={r} type="button" aria-pressed={value === r} onClick={() => onPick(value === r ? "" : r)} disabled={disabled}
        className={`min-h-10 rounded-full border px-3.5 text-[13px] font-semibold transition-colors ${value === r ? "border-primary bg-primary-soft text-primary" : "border-line bg-card text-muted hover:border-primary hover:text-ink"}`}>{r}</button>
    ))}
  </div>
);

type GiftLook = Awaited<ReturnType<typeof lookGifts>>;
/** Regalos automáticos, antes de devolver el dinero: ¿ya llegaron?, ¿todavía pueden salir? Se pregunta al abrir la ventana,
 *  porque el dinero se devuelve ANTES de guardar el reembolso y un regalo en cola saldría igual. */
function useGiftGuard(order: ChatOrder) {
  const [has] = useState(() => !!order.auto?.some((r) => isGiftRow(r) && !["cancelled", "manual"].includes(r.status)));
  const [look, setLook] = useState<GiftLook | null>(null), [busy, setBusy] = useState(has), [stopError, setStopError] = useState("");
  const [taken, setTaken] = useState<string[]>([]);
  const read = async () => { setBusy(true); setTaken([]); setLook(await lookGifts(order.dbId, "refunded")); setBusy(false); };
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- una sola vez, al abrir la ventana
  useEffect(() => { if (has) void read(); }, []);
  const stop = async () => {
    setBusy(true); setStopError("");
    const r = await stopGifts(order.dbId);
    if (r.error) setStopError(r.error);
    await read();
  };
  // Todo a la vez: uno ya le llegó, de otro no se sabe y otro todavía puede salir.
  const asks = look?.asks ?? [], live = !!look?.waiting, left = asks.some((q) => !taken.includes(q.ask));
  return {
    /** Todavía no se puede devolver el dinero sin riesgo. */
    hold: has && (!look || live || left), busy: busy && has, accept: asks.length && !left ? asks.map((q) => q.ask) : undefined,
    label: !has ? "" : busy ? "Mirando el regalo…" : live ? "Detén primero el regalo" : left ? (asks.length > 1 ? "Falta marcar las casillas" : "Falta marcar la casilla") : "",
    node: !has ? null : busy && !look ? (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-info-soft px-3.5 py-3 text-[13px] font-semibold text-ink"><Loader2 size={16} className="animate-spin text-info" aria-hidden /> Preguntando a tu panel de regalos si ya salió…</p>
    ) : asks.length || live ? (<>
      {asks.map((q) => <section key={q.ask} className="space-y-3 rounded-xl bg-danger-soft p-3.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-ink"><TriangleAlert size={17} aria-hidden className="text-danger" /> {q.title}</h3>
        <p>{q.error}</p>
        <MustCheck checked={taken.includes(q.ask)} onChange={(on) => setTaken((t) => [...t.filter((x) => x !== q.ask), ...(on ? [q.ask] : [])])}>Lo entiendo y quiero devolverle el dinero igual.</MustCheck>
        {q.ask !== "gift_sent" && <button type="button" disabled={busy} onClick={() => void read()} className="btn btn-secondary btn-sm"><Busy on={busy} Icon={Gift} /> Volver a mirar</button>}
      </section>)}
      {live && <section className="space-y-3 rounded-xl bg-warn-soft p-3.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-ink"><Gift size={17} aria-hidden className="text-warn" /> {look!.waiting > 1 ? "Los regalos todavía pueden salir solos" : asks.length ? "Otro regalo todavía puede salir solo" : "El regalo todavía puede salir solo"}</h3>
        <p>Está en la cola de tu panel. <b>Detenlo antes de devolver el dinero</b>: si no, el cliente podría quedarse con las dos cosas.</p>
        <button type="button" disabled={busy} onClick={() => void stop()} className="btn btn-primary btn-sm min-h-11"><Busy on={busy} Icon={Gift} /> {busy ? "Deteniendo…" : look!.waiting > 1 ? "Detener los regalos" : "Detener el regalo"}</button>
        {stopError && <ErrorLine>{stopError}</ErrorLine>}
      </section>}
    </>) : look?.error ? (
      <section className="space-y-3 rounded-xl bg-warn-soft p-3.5">
        <p>No pudimos saber si el regalo ya salió: {look.error} <b>No devuelvas el dinero hasta comprobarlo</b> aquí o en tu panel de regalos.</p>
        <button type="button" disabled={busy} onClick={() => void read()} className="btn btn-secondary btn-sm"><Busy on={busy} Icon={Gift} /> Volver a mirar</button>
      </section>
    ) : <p className="flex items-center gap-2 rounded-xl bg-ok-soft px-3.5 py-3 text-[13px] font-semibold text-ink"><PackageCheck size={16} className="flex-shrink-0 text-ok" aria-hidden /> El regalo automático no salió ni va a salir: puedes devolver el dinero.</p>,
  };
}

export function RefundSheet({ order, busy, error, onClose, onStatus, shots, wide, dragging, codes, linkSent, entered }: Base & {
  entered: boolean; shots: ShotsState; wide: boolean; dragging: boolean;
  /** Códigos del Club que ya se le enviaron: seguirían sirviendo después del reembolso. */
  codes: string[]; linkSent: boolean;
}) {
  const [amount, setAmount] = useState(order.total.toFixed(2));
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const id = useId(), n = shots.shots.length, sym = order.currency === "USD" ? "$" : "S/";
  const num = parseAmount(amount) ?? NaN; // «1,379.00», «1379» y «19,90» valen lo mismo que se lee
  const ok = amount.trim() !== "" && Number.isFinite(num) && num > 0 && num <= order.total + 0.005, part = ok && num < order.total - 0.005;
  const must = codes.length > 0 || linkSent;
  // El aviso cuenta TODO lo devuelto: con dos reembolsos, el último solo dice una parte.
  const back = refunded(order), over = !!back && ok && back.amount + num > order.total + 0.005;
  const gift = useGiftGuard(order), tiktok = useCloseTiktok(order, entered);
  const given = order.items.filter((i) => i.done); // «Ya lo entregué»: eso el cliente ya lo tiene
  // El precio de cada producto va siempre en soles: si pagó en dólares, se dice su parte de lo que pagó.
  const pen = (i: ChatOrder["items"][number]) => (i.price ?? 0) * i.quantity, sum = order.items.reduce((n, i) => n + pen(i), 0);
  const worth = (i: ChatOrder["items"][number]) => (!pen(i) ? "" : order.currency === "USD" ? ` (aprox. ${money((order.total * pen(i)) / sum, "USD")})` : ` (${money(pen(i))})`);
  return (
    <Shell title={`Reembolsar el pedido #${order.id}`} busy={busy} onClose={onClose} dirty={n > 0 || !!reason}
      main={(
        <button type="button" disabled={busy || gift.hold || gift.busy || !n || !ok || (must && !checked) || tiktok.hold} className="btn btn-danger"
          onClick={() => onStatus("reembolsado", { note: reason.trim() || undefined, images: shots.shots.map((s) => ({ data: s.data })), amount: num, ...(gift.accept ? { accept: gift.accept } : {}), ...tiktok.sent })}>
          <Busy on={busy} Icon={Undo2} /> {busy ? "Guardando el reembolso…" : gift.label ? gift.label : !ok ? "Confirmar reembolso" : !n ? "Falta la captura" : (must && !checked) || tiktok.hold ? "Falta marcar la casilla" : `Confirmar reembolso de ${money(num, order.currency)}`}
        </button>
      )}>
      {gift.node}
      {tiktok.node}
      <p>{gift.hold ? "Después devuélvele" : "Primero devuélvele"} el dinero{isKnownMethod(order.paymentMethod) ? ` (pagó por ${paymentLabel(order.paymentMethod)})` : " desde tu app"} y luego sube aquí la captura. El cliente verá en el chat el monto y la captura, y le llega un correo. El pedido queda como <b>Reembolsado</b>.</p>
      {order.refundedAt && (
        <Note note={{ id: "again", tone: "danger", Icon: TriangleAlert, text: `Ya le devolviste ${back ? money(back.amount, order.currency) : "dinero"}${back && back.times > 1 ? ` en ${back.times} veces, la última` : ""} el ${limaDateTime(order.refundedAt)}: sigue solo si es otro reembolso.${over ? ` Con este serían ${money(back.amount + num, order.currency)}, más que el pedido (${money(order.total, order.currency)}).` : ""}` }} />
      )}
      {codes.length > 0 && (
        <MustCheck checked={checked} onChange={setChecked}>Ya anulé en kidstoreperu.net {codes.length === 1 ? `el código ${codes[0]}` : `los códigos ${codes.join(", ")}`} o comprobé que no sirve. <span className="font-normal text-muted">Si no, puede activar el Club aunque le devuelvas el dinero.</span></MustCheck>
      )}
      {!codes.length && linkSent && (
        <MustCheck checked={checked} onChange={setChecked}>Ya comprobé qué pasó con el link de activación que le envié. <span className="font-normal text-muted">Podría usarlo aunque le devuelvas el dinero.</span></MustCheck>
      )}
      {given.length > 0 && <Note note={{ id: "given", tone: "warn", Icon: TriangleAlert, text: `Ya le entregaste ${given.map((i) => `${i.name}${worth(i)}`).join(", ")}. Si devuelves solo lo que falta, cambia el monto.` }} />}
      <div>
        <label htmlFor={id} className="field-label">¿Cuánto le devolviste?</label>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-36">
            <span aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-muted">{sym}</span>
            <input id={id} inputMode="decimal" autoComplete="off" value={amount} disabled={busy} aria-invalid={!!amount.trim() && !ok}
              onChange={(e) => setAmount(e.target.value.replace(/^\s*s\/\s?\.?/i, "").replace(/[^\d.,]/g, ""))} className="field pl-10 font-bold tabular-nums" />
          </div>
          <span className="text-[13px]">de {money(order.total, order.currency)}{part ? " · reembolso parcial" : ok ? " · todo el pedido" : ""}</span>
          {part && <button type="button" onClick={() => setAmount(order.total.toFixed(2))} className="btn btn-ghost btn-sm min-h-10 px-2 text-primary">Poner el total</button>}
        </div>
        {!!amount.trim() && !ok && <p className="field-error">Escribe un monto mayor que 0 y que no pase el total del pedido.</p>}
      </div>
      <div className="space-y-2.5">
        <p className="text-[13px] font-semibold text-ink">Motivo <span className="font-normal text-subtle">(opcional · el cliente lo verá)</span></p>
        <Reasons list={isTiktok(order) ? [TIKTOK_REFUND, ...REFUND_REASONS] : REFUND_REASONS} value={reason} onPick={setReason} disabled={busy} />
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} disabled={busy} aria-label="Motivo del reembolso" placeholder="O escribe el motivo…" className="field" />
      </div>
      <div className="space-y-2.5">
        <p className="text-[13px] font-semibold text-ink">Captura del reembolso <span className="font-normal text-subtle">(obligatoria)</span></p>
        <ShotPicker shots={shots.shots} onAdd={shots.add} onRemove={shots.remove} disabled={busy} dragging={dragging} wide={wide} hint="Subir la captura del reembolso" />
      </div>
      {(error || shots.error) && <ErrorLine>{error || shots.error}</ErrorLine>}
    </Shell>
  );
}

export function RejectSheet({ order, busy, error, onClose, onStatus, entered, initial = "" }: Base & { entered: boolean; initial?: string }) {
  const [reason, setReason] = useState(initial), tiktok = useCloseTiktok(order, entered);
  return (
    <Shell title={`Rechazar el pago · #${order.id}`} small busy={busy} onClose={onClose} dirty={!!reason && reason !== initial}
      main={<button type="button" disabled={busy || !reason.trim() || tiktok.hold} onClick={() => onStatus("rechazado", { note: reason.trim(), ...tiktok.sent })} className="btn btn-danger"><Busy on={busy} Icon={XCircle} /> {busy ? "Rechazando…" : !reason.trim() ? "Elige un motivo" : tiktok.hold ? "Falta marcar la casilla" : "Rechazar y avisar al cliente"}</button>}>
      {tiktok.node}
      <p><b>¿Por qué lo rechazas?</b> El cliente lo verá en el chat y en el correo que le llega.</p>
      <Reasons list={REJECT_REASONS} value={reason} onPick={setReason} disabled={busy} />
      <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} disabled={busy} aria-label="Motivo del rechazo" placeholder="O escribe el motivo…" className="field" />
      {error && <ErrorLine>{error}</ErrorLine>}
    </Shell>
  );
}

/** El pedido se corta a medias: que no queden su cuenta abierta ni tu tarjeta guardada en ella. `entered`: ya se marcó que se
 *  entró; entonces no basta con recordarlo. */
export function useCloseTiktok(order: Pick<ChatOrder, "items" | "status">, entered: boolean): { hold: boolean; sent: Pick<StatusOpts, "tiktok">; node: ReactNode } {
  const [closed, setClosed] = useState(false);
  return entered
    ? { hold: !closed, sent: { tiktok: { card: true, session: true } }, node: <MustCheck checked={closed} onChange={setClosed}>{CLOSED_TIKTOK}. <span className="font-normal text-muted">Ya entraste a su cuenta de TikTok: no dejes ahí tu tarjeta ni la sesión abierta.</span></MustCheck> }
    : { hold: false, sent: {}, node: isTiktok(order) && !UNPAID.includes(order.status) && <Note note={{ id: "tiktok", tone: "warn", Icon: LogOut, text: CLOSE_TIKTOK }} /> };
}

const LOGIN_QR = "tiktok.com/login/qrcode";
/** El QR de TikTok: se pega la captura, se lee en este equipo y sale solo. Al servidor viaja su enlace, nunca la imagen. */
export function QrSheet({ order, t, online, desk, dragging, onTake, onRetry, onClose }: {
  order: ChatOrder; t: TiktokLive | null; online: boolean; desk: TiktokDesk; dragging: boolean; onClose: () => void;
  /** Imágenes elegidas aquí (las pegadas y arrastradas llegan por ChatPanel). */
  onTake: (files: File[]) => void; onRetry: () => void;
}) {
  const file = useRef<HTMLInputElement>(null), drop = useRef<HTMLButtonElement>(null);
  const now = useNow(t?.until != null), step = t && stepNow(t, now), can = canSendQr(step), user = t?.user ?? tiktokUserOf(order);
  const { busy, error } = desk, Icon = busy ? Loader2 : ImageUp, doing = busy === "read" ? "Leyendo el QR…" : busy ? "Enviando el QR…" : "";
  return (
    <Shell title={`Enviar QR · #${order.id}`} small busy={!!busy} onClose={onClose} focus={drop}
      main={error?.retry && <button type="button" disabled={!!busy || !can} onClick={onRetry} className="btn btn-primary"><Busy on={busy === "qr"} Icon={RotateCw} /> Reintentar</button>}>
      {can ? <Note note={online ? { id: "on", tone: "ok", Icon: UserCheck, text: `Está en la página de su pedido.${step === "waiting" ? ` Su «Estoy listo» vale ${clock(leftNow(t!, now))} más.` : ""}` }
        : { id: "off", tone: "warn", Icon: UserX, text: "Ahora no está en la página de su pedido. El QR dura menos de 2 minutos: es mejor esperar a que vuelva." }} />
        : <Note note={{ id: "wait", tone: "warn", Icon: TriangleAlert, text: `Ahora no hace falta un QR. ${step ? `${TIKTOK_TAG[step].title}.` : ""}` }} />}
      {step === "qr" && <Note note={{ id: "has", tone: "warn", Icon: QrCode, text: "Ya tiene un QR en pantalla: si mandas otro, el anterior deja de servir." }} />}
      <ol className="list-decimal space-y-1.5 pl-5 marker:font-bold marker:text-ink">
        <li>En una <b>ventana de incógnito</b> abre <span className="inline-flex items-center gap-1 align-middle"><b className="font-mono text-[13px]" translate="no">{LOGIN_QR}</b><CopyButton text={`https://www.${LOGIN_QR}`} what="la dirección" /></span></li>
        <li>Si ya la tenías abierta, recárgala con <b>F5</b>: así el QR está recién hecho.</li>
        <li>Clic derecho en el QR → <b>Copiar imagen</b>, y aquí <b>Ctrl + V</b>.</li>
      </ol>
      <input ref={file} type="file" accept="image/*" hidden aria-label="Captura con el QR de TikTok" onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) onTake(fs); }} />
      <button ref={drop} type="button" disabled={!!busy || !can} onClick={() => file.current?.click()}
        className={`flex min-h-32 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors ${dragging ? "border-primary bg-primary-soft" : "border-line-strong bg-sunken hover:border-primary"} ${can ? "" : "opacity-60"}`}>
        <Icon size={24} aria-hidden className={busy ? "animate-spin text-primary" : "text-primary"} />
        <span className="font-bold text-ink">{doing || (dragging ? "Suelta la imagen" : "Pega aquí el QR (Ctrl + V)")}</span>
        {!busy && <span className="text-[13px]">Sale solo. También sirve una captura: pégala, arrástrala o toca para elegirla.</span>}
      </button>
      <p role="status" className="sr-only">{doing}</p>
      {error && <ErrorLine>{error.text}{error.code === "TOTP_NEEDED" && <> <a href="/admin?tab=seguridad" className="underline underline-offset-2">Abrir Seguridad</a></>}</ErrorLine>}
      <p className="flex items-start gap-2 text-[13px]"><QrCode size={16} aria-hidden className="mt-0.5 flex-shrink-0 text-subtle" /><span>La imagen se lee en este equipo y no se sube. {user && <>Cuando se abra la cuenta, comprueba que sea <b className="[overflow-wrap:anywhere]" translate="no">@{user}</b>.</>}</span></p>
    </Shell>
  );
}

/** El código del Club: se pega (solo el código, el enlace o el mensaje completo) y se ve la misma tarjeta que recibe el
 *  cliente. Con el código ya no queda nada por entregar: el servidor pasa el pedido a Entregado. */
export function ClubSheet({ order, status, club, codes, warnings, busy, setBusy, onOpen, onClose, onSent, onLost }: {
  order: ChatOrder; status: string; club: ClubState | null; warnings: OrderWarning[]; onOpen?: (dbId: string) => void; onClose: () => void;
  /** Códigos que ya se le enviaron. */
  codes: string[];
  busy: boolean; setBusy: (v: boolean) => void;
  /** Lo que respondió el servidor. La ventana sigue abierta si al pedido le faltan más códigos. */
  onSent: (r: Sent) => void;
  /** No hubo respuesta y ese código entregaba el pedido: puede que sí haya entrado. */
  onLost: () => void;
}) {
  const [input, setInput] = useState("");
  const [error, setError] = useState(""), [tip, setTip] = useState("");
  // Un envío por código: reintentar el mismo no lo duplica, y otro código nunca se toma por repetido.
  const ids = useRef(new Map<string, string>()), [round, setRound] = useState(0);
  const [used, setUsed] = useState(""), [reuse, setReuse] = useState(false); // el servidor dice que ese código ya se envió antes
  const field = useRef<HTMLInputElement>(null), id = useId();
  const code = parseClubCode(input), bad = !!input.trim() && !code;
  const [checked, setChecked] = useState(false), hold = (hasDanger(warnings) && !checked) || (!!used && !reuse);
  const { units, only, left } = clubPlan(order.items, codes), open = status === "procesando";
  const closes = open && only && left <= 1;
  const write = (v: string) => { setInput(v); setError(""); setTip(""); setUsed(""); setReuse(false); };
  useEffect(() => { if (round) field.current?.focus(); }, [round]); // listo para pegar el siguiente
  async function paste() {
    let text: string;
    try { text = await navigator.clipboard.readText(); } catch {
      setTip("El navegador no dejó leer lo que copiaste: pégalo tú en la casilla (Ctrl+V)."); field.current?.focus(); return;
    }
    // Lo copiado puede ser cualquier cosa: solo se usa si trae un código.
    const found = parseClubCode(text);
    if (found) write(found); else setTip("Lo último que copiaste no tiene un código del Club. Cópialo en kidstoreperu.net y vuelve a pulsar «Pegar».");
  }
  async function send() {
    if (!code || busy || hold) return;
    setBusy(true); setError("");
    if (!ids.current.has(code)) ids.current.set(code, newClientId());
    const r = await postMessage(order.dbId, ids.current.get(code)!, { clubCode: code, reuse: reuse || undefined });
    setBusy(false);
    if (r.code === CODE_USED) setUsed(r.error ?? "Ese código ya se envió antes.");
    else if (r.error !== undefined) { setError(r.error); if (r.unsure && closes) onLost(); }
    else {
      if (r.left) { write(""); setRound(round + 1); }
      onSent(r);
    }
  }
  return (
    <Shell title={`Código del Club · #${order.id}`} small busy={busy} onClose={onClose} dirty={!!input.trim()} focus={field}
      main={<button type="button" disabled={busy || !code || hold} onClick={() => void send()} className="btn btn-success"><Busy on={busy} Icon={closes ? PackageCheck : Ticket} /> {busy ? "Enviando…" : code && hold ? "Marca la casilla para enviar" : closes ? "Enviar y marcar Entregado" : "Enviar el código"}</button>}>
      <Doubts list={warnings} checked={checked} onCheck={setChecked} onOpen={onOpen} />
      {open && units > 1 && left > 0
        ? <Note note={{ id: "units", tone: "info", Icon: Ticket, text: `Este pedido lleva ${units} Clubs: un código por cada uno. ${left === 1 ? "Falta 1." : `Faltan ${left}.`}` }} />
        : club?.codeSent && <Note note={{ id: "sent", tone: "warn", Icon: TriangleAlert, text: "Ya le enviaste un código en este pedido: manda otro solo si el anterior no funcionó, y anula el anterior." }} />}
      {club?.choice === "access" && <Note note={{ id: "access", tone: "warn", Icon: TriangleAlert, text: "Pidió que lo actives tú con su cuenta: envíale un código solo si ya no vas a hacerlo así." }} />}
      <div>
        <label htmlFor={id} className="field-label">Pega el mensaje de kidstoreperu.net</label>
        <div className="flex gap-2">
          <input id={id} ref={field} value={input} onChange={(e) => write(e.target.value)} disabled={busy} aria-invalid={bad} aria-describedby={`${id}-h`}
            onPaste={(e) => { const found = parseClubCode(e.clipboardData.getData("text")); if (found) { e.preventDefault(); write(found); } }}
            onKeyDown={(e) => { if (e.key === "Enter" && code) { e.preventDefault(); void send(); } }}
            placeholder="KS-XXXX-XXXX-XXXX" spellCheck={false} autoComplete="off" className="field min-w-0 flex-1 font-mono font-bold tracking-wider" />
          <button type="button" onClick={() => void paste()} disabled={busy} className="btn btn-secondary flex-shrink-0 px-3.5"><ClipboardPaste size={17} aria-hidden /> Pegar</button>
        </div>
        <p id={`${id}-h`} aria-live="polite" className={bad || tip ? "field-error" : "field-help"}>
          {bad ? "No encuentro un código ahí. Debe verse así: KS-XXXX-XXXX-XXXX." : tip || (code ? "" : "Sirve el mensaje completo, el enlace o solo el código.")}
        </p>
      </div>
      {used && (
        <section className="space-y-3 rounded-xl bg-danger-soft p-3.5">
          <p role="alert" className="flex items-start gap-2 font-bold text-ink"><TriangleAlert size={17} aria-hidden className="mt-0.5 flex-shrink-0 text-danger" /> {used}</p>
          <p>¿Copiaste el del pedido anterior? Si ya se canjeó, a este cliente no le va a servir.</p>
          <MustCheck checked={reuse} onChange={setReuse}>Ya lo comprobé: ese código sigue libre y quiero enviarlo.</MustCheck>
        </section>
      )}
      {code && (
        <div>
          <p className="field-label">Así le llega al cliente</p>
          <div inert className="rounded-2xl bg-page p-3"><div className="w-fit max-w-full rounded-2xl rounded-bl-md border border-line bg-card px-3.5 py-2.5 text-ink"><ClubCard code={code} EN={false} /></div></div>
        </div>
      )}
      <p className="text-[13px]">{closes ? <>Al enviarlo, el pedido queda <b>Entregado</b> y le avisamos al cliente para que lo canjee.</>
        : !open ? "Le llega en el chat, con un aviso."
        : only ? <>Con el último código, el pedido queda <b>Entregado</b>.</>
        : <>El pedido lleva algo más: cuando entregues todo, márcalo <b>Entregado</b>.</>}</p>
      {error && <ErrorLine>{error}</ErrorLine>}
    </Shell>
  );
}
