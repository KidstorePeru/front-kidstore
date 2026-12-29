"use client";
import { memo, useMemo, type ReactNode } from "react";
import Image from "next/image";
import { Check, CheckCheck, Clock } from "lucide-react";
import { type ChatMessage, chatDay, chatTime, isNewDay, refundMoney, statusLine } from "@/lib/orderChat";
import { tone, type Tone } from "@/lib/tones";
import ChatStatusIcon from "../ChatStatusIcon";
import Bubble from "./Bubble";
import type { OutItem } from "./useOutbox";

interface Row { key: string; mine: boolean; auto: boolean; at: string; m?: ChatMessage; out?: OutItem }
type Block = { type: "status"; key: string; m: ChatMessage } | { type: "group"; key: string; rows: Row[] };
interface Day { key: string; at: string; blocks: Block[] }

const GROUP_MS = 3 * 60_000;

/** Días → grupos de la misma persona (menos de 3 minutos entre mensajes) y avisos de estado. */
/** Lo que ya dice la tarjeta de arriba (y el saludo automático) no se repite aquí: cada intento con TikTok serían tres avisos más. */
const UNSAID = ["payment_review", "tt_ready", "tt_qr", "tt_ok", "tt_code", "tt_code_sent", "tt_again", "tt_other"];
export const unsaid = (m: ChatMessage) => m.kind === "status" && UNSAID.includes(m.status ?? "");

function arrange(messages: ChatMessage[], pending: OutItem[], keyOf: (m: ChatMessage) => string): Day[] {
  const days: Day[] = [];
  let prevAt: string | undefined;
  const dayFor = (at: string, key: string) => {
    if (isNewDay(prevAt, at) || !days.length) days.push({ key: `d-${key}`, at, blocks: [] });
    return days[days.length - 1];
  };
  const add = (row: Row) => {
    const day = dayFor(row.at, row.key);
    const block = day.blocks.at(-1);
    const near = block?.type === "group" ? block.rows.at(-1)! : null;
    if (near && near.mine === row.mine && near.auto === row.auto && Date.parse(row.at) - Date.parse(near.at) < GROUP_MS) (block as { rows: Row[] }).rows.push(row);
    else day.blocks.push({ type: "group", key: row.key, rows: [row] });
    prevAt = row.at;
  };
  for (const m of messages) {
    if (m.kind === "status") {
      if (unsaid(m)) continue;
      dayFor(m.at, String(m.id)).blocks.push({ type: "status", key: String(m.id), m });
      prevAt = m.at;
    } else add({ key: keyOf(m), mine: m.from === "customer", auto: !!m.auto, at: m.at, m });
  }
  for (const out of pending) add({ key: out.clientId, mine: true, auto: false, at: out.at, out });
  return days;
}

const fullDate = (iso: string, EN: boolean) => new Date(iso).toLocaleString(EN ? "en-US" : "es-PE", { dateStyle: "full", timeStyle: "short" });

function MessageList({ messages, pending, keyOf, seen, openedAt, today, token, EN, onOpen, onRetry, onDiscard, action }: {
  messages: ChatMessage[];
  pending: OutItem[];
  keyOf: (m: ChatMessage) => string;
  /** Último mensaje que leyó el equipo. */
  seen: number;
  openedAt: number;
  /** El día que es hoy (al pasar la medianoche, «Hoy» se vuelve «Ayer»). */
  today?: string;
  token: string;
  EN: boolean;
  onOpen: (id: number) => void;
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
  /** Botón dentro de un mensaje concreto. */
  action?: { id: number; node: ReactNode } | null;
}) {
  const days = useMemo(() => arrange(messages, pending, keyOf), [messages, pending, keyOf]);
  return days.map((d) => (
    <div key={d.key} className="flex flex-col gap-3 pb-3">
      <p className="flex justify-center">
        <span className="rounded-full border border-line-soft bg-card px-3 py-1 text-xs font-semibold text-muted">{chatDay(d.at, EN, today ? Date.parse(today) : undefined)}</span>
      </p>
      {d.blocks.map((b) => b.type === "status" ? <StatusRow key={b.key} m={b.m} EN={EN} /> : (
        <Group key={b.key} rows={b.rows} seen={seen} openedAt={openedAt} token={token} EN={EN} onOpen={onOpen} onRetry={onRetry} onDiscard={onDiscard} action={action} />
      ))}
    </div>
  ));
}
export default memo(MessageList);

function Group({ rows, seen, openedAt, token, EN, onOpen, onRetry, onDiscard, action }: {
  rows: Row[]; seen: number; openedAt: number; token: string; EN: boolean; onOpen: (id: number) => void; onRetry: (id: string) => void; onDiscard: (id: string) => void;
  action?: { id: number; node: ReactNode } | null;
}) {
  const { mine, auto } = rows[0];
  const end = rows[rows.length - 1];
  return (
    <div className={`flex gap-2 ${mine ? "justify-end pl-10 sm:pl-16" : "items-end pr-3 sm:pr-16"}`}>
      {!mine && <TeamAvatar size={28} className="mb-[22px]" />}
      <div className={`flex min-w-0 flex-col gap-[3px] ${mine ? "items-end" : "items-start"}`}>
        {rows.map((r, i) => (
          <Bubble key={r.key} m={r.m} out={r.out} mine={mine} first={i === 0} fresh={!r.m || r.m.id > openedAt}
            token={token} EN={EN} onOpen={onOpen} onRetry={onRetry} onDiscard={onDiscard}
            action={action && r.m?.id === action.id ? action.node : undefined} />
        ))}
        <p className="flex items-center gap-1 px-1 text-xs text-subtle">
          <time dateTime={end.at} title={fullDate(end.at, EN)}>{chatTime(end.at, EN)}</time>
          {auto && <span>· {EN ? "Automatic message" : "Mensaje automático"}</span>}
          {mine && <Ticks row={end} seen={seen} EN={EN} />}
        </p>
      </div>
    </div>
  );
}

/** Enviando · Enviado · Visto. (Si falló, lo dice la propia burbuja con «Reintentar».) */
function Ticks({ row, seen, EN }: { row: Row; seen: number; EN: boolean }) {
  if (row.out?.state === "failed") return null;
  if (row.out && row.out.state !== "sent") return <span className="flex items-center gap-1">· <Clock size={13} aria-hidden /> {EN ? "Sending…" : "Enviando…"}</span>;
  const read = !!row.m && seen >= row.m.id;
  return read
    ? <span className="flex items-center gap-1 text-primary">· <CheckCheck size={15} aria-hidden /> {EN ? "Seen" : "Visto"}</span>
    : <span className="flex items-center gap-1">· <Check size={14} aria-hidden /> {EN ? "Sent" : "Enviado"}</span>;
}

export function TeamAvatar({ size, className = "" }: { size: number; className?: string }) {
  return (
    <span aria-hidden className={`flex flex-shrink-0 items-center justify-center rounded-full border border-line bg-card ${className}`} style={{ width: size, height: size }}>
      <Image src="/brand/kidstore-isotipo.png" alt="" width={256} height={243} className="h-auto" style={{ width: Math.round(size * 0.62) }} />
    </span>
  );
}

function StatusRow({ m, EN }: { m: ChatMessage; EN: boolean }) {
  const s = statusLine(m.status, EN, m.rating);
  const text = m.status === "received" ? (EN ? "You confirmed you received it" : "Confirmaste que lo recibiste")
    : m.status === "problem" ? (EN ? "You reported a problem" : "Reportaste un problema")
    : m.status === "club_code" ? (EN ? "You chose to activate it yourself with a code" : "Elegiste activarlo tú mismo con un código")
    : m.status === "club_access" ? (EN ? "You chose that we activate it with your account" : "Elegiste que lo activemos con tu cuenta")
    : m.status === "tt_open" ? (EN ? "We're loading your coins" : "Estamos cargando tus monedas")
    : s.text;
  const t: Tone = m.status === "refunded" ? "pink" : m.status === "problem" ? "warn" : s.tone === "ok" ? "ok" : s.tone === "bad" ? "danger" : "gray";
  return (
    <div className="flex justify-center px-4">
      {/* El fondo del tono va sobre el de tarjeta: encima de los dibujos del chat se lee igual. */}
      <p className="rounded-2xl border border-line-soft bg-card text-center text-[13px] font-semibold leading-snug">
        <span className="flex flex-col items-center gap-0.5 rounded-2xl px-3.5 py-2" style={tone(t)}>
          <span className="flex items-center gap-1.5"><ChatStatusIcon status={m.status} size={15} /> {text}{m.amount != null ? ` · ${refundMoney({ amount: m.amount, currency: m.currency })}` : ""}</span>
          {m.note && <span className="font-normal text-ink [overflow-wrap:anywhere]">{m.note}</span>}
          <time dateTime={m.at} title={fullDate(m.at, EN)} className="text-xs font-normal text-muted">{chatTime(m.at, EN)}</time>
        </span>
      </p>
    </div>
  );
}
