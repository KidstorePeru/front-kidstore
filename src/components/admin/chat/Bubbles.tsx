"use client";
// Los mensajes del chat del panel: agrupados por quien escribe, con separador de día y su estado (enviado, visto, falló).
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowDown, Bot, Camera, Check, CheckCheck, ExternalLink, Eye, EyeOff, Link2, Loader2, Lock, Maximize2, ReceiptText, RotateCw, Ticket, Trash2, TriangleAlert, Undo2,
} from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { ClubCard } from "@/components/orders/chat/CodeCards";
import ChatStatusIcon from "@/components/orders/ChatStatusIcon";
import TeamText from "@/components/orders/chat/TeamText";
import { chatDay, type ChatMessage, chatTime, isNewDay, refundMoney, statusLine } from "@/lib/orderChat";
import { loginName } from "@/lib/signIn";
import { tone, type Tone } from "@/lib/tones";
import { cleanText } from "../orderFields";
import { CopyButton } from "./bits";
import { oddHosts, posing, quote } from "./claims";
import { call } from "./net";
import type { OutMessage } from "./store";

/** Lo que mandó con el botón seguro. `platform`: con qué inicia sesión (los de antes no lo dicen). */
interface Access { login: string; password: string; platform?: string }

/** Mensajes seguidos de la misma persona en menos de 5 minutos: van juntos y la hora sale solo en el último. */
const together = (a: ChatMessage | undefined, b: ChatMessage | undefined) => !!a && !!b && a.kind !== "status" && b.kind !== "status"
  && a.from === b.from && !!a.auto === !!b.auto && !isNewDay(a.at, b.at) && Math.abs(Date.parse(b.at) - Date.parse(a.at)) < 5 * 60_000;

export function Messages({ messages, out, dbId, seenByCustomer, total, guard, zoom, onZoom, onRetry, onDiscard }: {
  messages: ChatMessage[];
  /** Lo que se está enviando o no salió. */
  out: OutMessage[];
  dbId: string;
  seenByCustomer: number;
  /** «S/ 22.90 por Yape»: lo que debe decir la captura del pago. */
  total: string;
  /** Antes de abrir el acceso: false = se arrepintió. */
  guard: () => Promise<boolean>;
  /** La imagen abierta en grande. */
  zoom: ChatMessage | null;
  onZoom: (m: ChatMessage | null) => void;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
}) {
  const lastSeen = [...messages].reverse().find((m) => m.from === "admin" && m.kind !== "status" && m.id <= seenByCustomer)?.id;
  return (
    <>
      {messages.map((m, i) => {
        const prev = messages[i - 1], next = messages[i + 1], day = isNewDay(prev?.at, m.at);
        return (
          <div key={m.id}>
            {day && <p className="my-3 text-center text-xs font-bold text-subtle"><span className="rounded-full border border-line-soft bg-card px-3 py-1">{chatDay(m.at)}</span></p>}
            {m.kind === "status" ? <StatusMessage m={m} /> : (
              <Bubble m={m} dbId={dbId} first={!together(prev, m)} last={!together(m, next)} total={total} guard={guard} onZoom={onZoom}
                state={m.from !== "admin" ? null : m.id <= seenByCustomer ? (m.id === lastSeen ? "last-seen" : "seen") : "sent"} />
            )}
          </div>
        );
      })}
      {out.map((m) => <Outgoing key={m.clientId} m={m} onRetry={onRetry} onDiscard={onDiscard} />)}
      <ImageDialog m={zoom} dbId={dbId} total={total} onClose={() => onZoom(null)} />
    </>
  );
}

function StatusMessage({ m }: { m: ChatMessage }) {
  const s = statusLine(m.status, false, m.rating);
  const t: Tone = m.status === "refunded" ? "pink" : s.tone === "ok" ? "ok" : s.tone === "bad" ? "danger" : "gray";
  return (
    <div className="my-3 flex justify-center">
      <p className="flex max-w-[92%] items-start gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-semibold leading-snug" style={tone(t)}>
        <span className="mt-0.5"><ChatStatusIcon status={m.status} size={15} /></span>
        <span className="min-w-0 break-words">{s.text}{m.amount != null ? ` · ${refundMoney({ amount: m.amount, currency: m.currency })}` : ""}{m.note ? `: ${m.note}` : ""} <span className="whitespace-nowrap font-medium">· {chatTime(m.at)}</span></span>
      </p>
    </div>
  );
}

const Caption = ({ Icon, children }: { Icon: typeof Ticket; children: ReactNode }) => (
  <span className="mb-1.5 flex items-start gap-1.5 text-[13px] font-bold leading-snug"><Icon size={15} aria-hidden className="mt-px flex-shrink-0" /> <span>{children}</span></span>
);

function Bubble({ m, dbId, first, last, state, total, guard, onZoom }: {
  m: ChatMessage; dbId: string; first: boolean; last: boolean; state: "sent" | "seen" | "last-seen" | null; total: string;
  guard: () => Promise<boolean>; onZoom: (m: ChatMessage) => void;
}) {
  const mine = m.from === "admin", src = `/api/admin-orders/${dbId}/messages/${m.id}/image`;
  // Lo que escribiste tú, en color de marca; lo que mandó el sistema solo, en suave: de un vistazo se ve qué fue a mano.
  // El código del Club se ve igual que en el chat del cliente: una tarjeta.
  const look = !mine || m.clubCode ? "border border-line bg-card text-ink" : m.auto ? "border border-line-soft bg-primary-soft text-ink" : "bg-primary text-on-primary";
  const linkClass = m.auto ? "text-primary" : "text-inherit";
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"} ${first ? "mt-3" : "mt-1"}`}>
      <div className={`min-w-0 max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[15px] leading-normal lg:text-sm @min-[560px]/msgs:max-w-[76%] ${look} ${mine ? (last ? "rounded-br-md" : "") : last ? "rounded-bl-md" : ""}`}>
        {m.kind === "access" ? <AccessCard m={m} dbId={dbId} guard={guard} />
          : m.kind === "image" ? (
            <>
              {m.proof && <Caption Icon={ReceiptText}>Comprobante de pago</Caption>}
              {m.newProof && <Caption Icon={ReceiptText}>Nueva captura, después del rechazo</Caption>}
              {m.delivery && <Caption Icon={Camera}>Captura de la entrega</Caption>}
              {m.refund && <Caption Icon={Undo2}>Captura del reembolso</Caption>}
              <ChatImage src={src} proof={!!m.proof || !!m.newProof} onOpen={() => onZoom(m)} />
              {(m.proof || m.newProof) && <span className="mt-2 block text-[13px]">Debe decir <b>{total}</b>. Mira también la fecha y el n.º de operación.</span>}
              {m.text && <span className="mt-1.5 block whitespace-pre-wrap [overflow-wrap:anywhere]">{mine ? <TeamText text={m.text} auto={!!m.auto} fmt={!!m.fmt} ownLinks linkClass={linkClass} /> : cleanText(m.text)}</span>}
              {!mine && <Caution text={m.text} />}
            </>
          ) : (
            <>
              {m.activationLink && <Caption Icon={Link2}>Link de activación · lo ve con «Activar mi Nitro» y los pasos</Caption>}
              {mine && m.clubCode ? <ClubCard code={m.clubCode} EN={/^Your /.test(m.text ?? "")} />
                : mine && !m.activationLink ? <OurText text={m.text ?? ""} auto={!!m.auto} fmt={!!m.fmt} linkClass={linkClass} />
                // Lo del cliente, tal cual. Y el link del Nitro no se toca aquí: abrirlo por error lo gastaría.
                : <span className="block whitespace-pre-wrap [overflow-wrap:anywhere]">{mine ? m.text : cleanText(m.text)}</span>}
              {!mine && <Caution text={m.text} />}
            </>
          )}
      </div>
      {last && (
        <p className="mt-1 flex items-center gap-1 px-1 text-xs text-subtle">
          {m.auto && <><Bot size={14} aria-hidden /> Automático ·</>} <time dateTime={m.at}>{chatTime(m.at)}</time>
          {state === "last-seen" ? <span className="flex items-center gap-1 font-semibold text-info">· <CheckCheck size={15} aria-hidden /> Visto</span>
            : state === "seen" ? <CheckCheck size={15} role="img" aria-label="Visto" className="text-info" />
            : state === "sent" ? <Check size={15} role="img" aria-label="Enviado, aún no lo ve" /> : null}
        </p>
      )}
    </div>
  );
}

/** Un mensaje del cliente que imita un aviso nuestro o que trae un enlace desconocido. */
function Caution({ text }: { text?: string }) {
  const host = oddHosts(text)[0], fake = posing(text) === 2;
  if (!host && !fake) return null;
  return (
    <span className="mt-2 flex items-start gap-1.5 border-t border-line pt-2 text-[13px] font-semibold leading-snug text-danger">
      <TriangleAlert size={15} aria-hidden className="mt-px flex-shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">{fake ? "Lo escribió el cliente, no es un aviso de KidStore. Mira el pago en tu cuenta." : `Este enlace lleva a «${host}»: no lo abras ni escribas claves ahí.`}</span>
    </span>
  );
}

/** Lo que mandamos nosotros. Los automáticos que de verdad son largos (los pasos del Nitro, varias cuentas) se pliegan, para
 *  que se vea lo que escribió el cliente. */
function OurText({ text, auto, fmt, linkClass }: { text: string; auto: boolean; fmt: boolean; linkClass: string }) {
  const [open, setOpen] = useState(false);
  const long = auto && text.length > LONG_AUTO, shut = long && !open;
  return (
    <>
      <span className={`[overflow-wrap:anywhere] ${shut ? "line-clamp-4" : "block"}`}>
        <TeamText text={text} auto={auto} fmt={fmt} linkClass={linkClass} ownLinks flat={shut} />
      </span>
      {long && <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="-mb-2 flex min-h-10 items-center lg:-mb-1 lg:mt-0.5 lg:min-h-8 text-[13px] font-bold text-primary underline-offset-2 hover:underline">{open ? "Ver menos" : "Ver todo"}</button>}
    </>
  );
}
const LONG_AUTO = 520;

function ChatImage({ src, proof, onOpen }: { src: string; proof: boolean; onOpen: () => void }) {
  const [state, setState] = useState<"loading" | "ok" | "fail">("loading");
  const [tries, setTries] = useState(0);
  if (state === "fail") {
    return (
      <span className="flex w-56 max-w-full flex-col items-center gap-2 rounded-xl bg-sunken px-4 py-6 text-center text-[13px] font-semibold text-muted">
        <TriangleAlert size={20} aria-hidden /> No se pudo cargar la imagen
        <button type="button" onClick={() => { setTries((n) => n + 1); setState("loading"); }} className="btn btn-secondary btn-sm min-h-10"><RotateCw size={15} aria-hidden /> Reintentar</button>
      </span>
    );
  }
  return (
    <button type="button" onClick={onOpen} aria-label={proof ? "Ver el comprobante en grande" : "Ver la imagen en grande"} className="group relative block cursor-zoom-in overflow-hidden rounded-xl bg-sunken">
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por el proxy del panel */}
      <img src={tries ? `${src}?r=${tries}` : src} alt="" loading="lazy" onLoad={() => setState("ok")} onError={() => setState("fail")}
        // Mientras carga ocupa su alto máximo: si creciera después, el chat se quedaría a medias en vez de en lo último.
        className={`min-w-40 max-w-full object-contain ${proof ? "max-h-72" : "max-h-60"} ${state === "loading" ? "h-72" : "h-auto min-h-32"}`} />
      {state === "loading" && <Loader2 size={20} aria-hidden className="absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 animate-spin text-muted" />}
      <span aria-hidden className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white opacity-90 group-hover:opacity-100"><Maximize2 size={15} /></span>
    </button>
  );
}

/** La imagen en grande, sin salir del chat; en el comprobante, con lo que debe decir. */
function ImageDialog({ m, dbId, total, onClose }: { m: ChatMessage | null; dbId: string; total: string; onClose: () => void }) {
  const src = m ? `/api/admin-orders/${dbId}/messages/${m.id}/image` : "";
  return (
    <Dialog open={!!m} onClose={onClose} title={m?.proof ? "Comprobante de pago" : m?.newProof ? "Nueva captura del pago" : m?.delivery ? "Captura de la entrega" : m?.refund ? "Captura del reembolso" : "Imagen del chat"} variant="sheet" width={720} closeOnBack bodyClassName="p-0"
      footer={(
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-sm text-muted">{m?.proof || m?.newProof ? <>Debe decir <b className="text-ink">{total}</b>. Mira también la fecha y el n.º de operación.</> : m ? `${chatDay(m.at)}, ${chatTime(m.at)}` : ""}</p>
          <a href={src} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm min-h-11"><ExternalLink size={16} aria-hidden /> Tamaño real</a>
        </div>
      )}>
      <div className="flex min-h-64 items-center justify-center bg-sunken">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por el proxy del panel */}
        {m && <img src={src} alt={m.proof || m.newProof ? "Comprobante que subió el cliente" : "Imagen del chat"} className="max-h-[72dvh] max-w-full object-contain" />}
      </div>
    </Dialog>
  );
}

/** Un mensaje tuyo que está saliendo o que no salió. */
function Outgoing({ m, onRetry, onDiscard }: { m: OutMessage; onRetry: (id: string) => void; onDiscard: (id: string) => void }) {
  const failed = m.state === "failed";
  return (
    <div className="mt-3 flex flex-col items-end">
      <div className={`min-w-0 max-w-[88%] rounded-2xl rounded-br-md px-3.5 py-2.5 text-[15px] leading-normal lg:text-sm @min-[560px]/msgs:max-w-[76%] ${failed ? "border border-danger bg-danger-soft text-ink" : m.clubCode ? "border border-line bg-card text-ink" : "bg-primary text-on-primary"}`}>
        {m.image
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL)
          ? <img src={m.image.preview} alt="Imagen que estás enviando" className="max-h-60 max-w-full rounded-xl" />
          : m.clubCode && !failed ? <ClubCard code={m.clubCode} EN={false} />
          : <span className="block whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text ? <TeamText text={m.text} ownLinks linkClass="text-inherit" /> : m.clubCode ?? m.activationLink}</span>}
      </div>
      {failed ? (
        <div role="alert" className="mt-1.5 flex flex-wrap items-center justify-end gap-2">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-danger"><TriangleAlert size={15} aria-hidden /> {m.error}</p>
          <button type="button" onClick={() => onRetry(m.clientId)} className="btn btn-secondary btn-sm min-h-10 lg:min-h-9"><RotateCw size={15} aria-hidden /> Reintentar</button>
          <button type="button" onClick={() => onDiscard(m.clientId)} className="btn btn-ghost btn-sm min-h-10 px-3 lg:min-h-9"><Trash2 size={15} aria-hidden /> Quitar</button>
        </div>
      ) : (
        <p className="mt-1 flex items-center gap-1 px-1 text-xs text-subtle">
          {m.state === "sending" ? <><Loader2 size={13} aria-hidden className="animate-spin" /> Enviando…</> : <><time dateTime={m.at}>{chatTime(m.at)}</time> <Check size={15} role="img" aria-label="Enviado, aún no lo ve" /></>}
        </p>
      )}
    </div>
  );
}

function AccessCard({ m, dbId, guard }: { m: ChatMessage; dbId: string; guard: () => Promise<boolean> }) {
  const [data, setData] = useState<Access | null>(null);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // El acceso se oculta solo a los 2 minutos de abrirlo.
  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => { setData(null); setShow(false); }, 120_000);
    return () => clearTimeout(t);
  }, [data]);

  async function reveal() {
    if (!(await guard())) return;
    setLoading(true); setError("");
    const { ok, status, json } = await call(`/api/admin-orders/${dbId}/messages/${m.id}/access`, { cache: "no-store" });
    setLoading(false);
    if (ok && json.access) setData(json.access as Access);
    else setError(!status ? "No se pudo conectar con el servidor. Inténtalo de nuevo." : typeof json.error === "string" ? json.error : "No se pudo abrir.");
  }
  // De qué producto es (cuando el pedido pide más de una cuenta).
  const { item } = m, product = item ? quote(item, 80) : "";

  return (
    <div className="min-w-[230px]">
      <p className="flex items-start gap-1.5 font-bold"><Lock size={16} aria-hidden className="mt-[3px] flex-shrink-0 text-ok" /> <span className="min-w-0 break-words">Acceso a la cuenta{product && ` · ${product}`}</span></p>
      {!m.accessAvailable ? <p className="mt-0.5 text-[13px] text-muted">Ya se borró (lo entregaste, terminó el pedido o pasaron 24 h).</p>
        : data ? (
          <div className="mt-2">
            <div className="divide-y divide-line-soft">
              {data.platform && <div className="py-1.5"><p className="text-xs text-subtle">Inicia sesión con</p><p className="text-sm font-semibold">{data.platform}</p></div>}
              <Secret label={loginName(data.login, data.platform)} value={data.login} visible />
              {data.password ? <Secret label="Contraseña" value={data.password} visible={show} onToggle={() => setShow((v) => !v)} />
                : <p className="py-2 text-[13px] leading-snug">Sin contraseña: se entra con un código que le llega al cliente. Pídeselo con el atajo <b>«Pedir código»</b>.</p>}
            </div>
            <p className="mt-1.5 text-xs text-subtle">Se oculta solo en 2 minutos y se borra al marcar Entregado o Rechazado.</p>
          </div>
        ) : (
          <>
            <button type="button" onClick={() => void reveal()} disabled={loading} className="btn btn-success btn-sm mt-2 min-h-11 lg:min-h-10">
              {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Eye size={16} aria-hidden />} Ver acceso
            </button>
            {error && <p role="alert" className="mt-1.5 text-[13px] font-semibold text-danger">{error}</p>}
          </>
        )}
    </div>
  );
}

function Secret({ label, value, visible, onToggle }: { label: string; value: string; visible: boolean; onToggle?: () => void }) {
  return (
    <div className="flex items-center gap-1 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-subtle">{label}</p>
        <p className="font-mono text-sm font-semibold [overflow-wrap:anywhere]">{visible ? value : "•".repeat(Math.min(12, value.length || 8))}</p>
      </div>
      {onToggle && (
        <button type="button" onClick={onToggle} aria-label={visible ? "Ocultar la contraseña" : "Mostrar la contraseña"} className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[10px] text-muted hover:bg-card-hover hover:text-ink">
          {visible ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
        </button>
      )}
      <CopyButton text={value} what={label.toLowerCase()} />
    </div>
  );
}

/** Botón «↓ N mensajes nuevos» sobre la lista. En el celular, redondo y a un lado: en el centro tapaba lo que se leía. */
export function ToBottom({ narrow, away, unseen, onClick }: { narrow: boolean; away: boolean; unseen: number; onClick: () => void }) {
  if (!away) return null;
  if (narrow) return (
    <button type="button" onClick={onClick} aria-label={unseen ? `Ir a lo último: ${unseen === 1 ? "1 mensaje nuevo" : `${unseen} mensajes nuevos`}` : "Ir a lo último"}
      className={`absolute bottom-3 right-3 z-10 flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-2.5 text-[13px] font-bold shadow-float ${unseen ? "border-transparent bg-primary text-on-primary" : "border-line bg-card text-ink"}`}>
      {unseen > 0 && <span>{unseen}</span>}<ArrowDown size={19} aria-hidden />
    </button>
  );
  return (
    <button type="button" onClick={onClick}
      className={`btn btn-sm absolute bottom-3 left-1/2 z-10 min-h-11 -translate-x-1/2 rounded-full shadow-float lg:min-h-10 ${unseen ? "btn-primary" : "btn-secondary"}`}>
      <span aria-hidden>↓</span> {unseen ? (unseen === 1 ? "1 mensaje nuevo" : `${unseen} mensajes nuevos`) : "Ir a lo último"}
    </button>
  );
}
