"use client";
// Aviso de la comprobación de un regalo (lib/giftCheck.ts). El mismo en la ficha del objeto, la compra y «Mi pedido».
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, CircleHelp, Clock, Loader2, RefreshCw, TriangleAlert, UserPlus } from "lucide-react";
import { CopyBox } from "@/components/orders/chat/CodeCards";
import { botsTip, giftSays, needsAdd, noAnswer, type GiftAnswer } from "@/lib/giftCheck";
import { toneBox, type Tone } from "@/lib/tones";

const LOOK: Partial<Record<GiftAnswer["status"], { tone: Tone; Icon: typeof Clock }>> = {
  ready: { tone: "ok", Icon: CheckCircle2 }, waiting_friendship: { tone: "info", Icon: Clock }, pending_acceptance: { tone: "info", Icon: Clock },
  not_added: { tone: "warn", Icon: UserPlus }, unavailable: { tone: "info", Icon: Clock },
};

/** Lo que hace falta saber para el aviso. El mismo objeto = la misma respuesta (de ahí sale la cuenta atrás). */
export type GiftFacts = Pick<GiftAnswer, "status" | "message" | "readyAt" | "accounts" | "bots" | "added" | "slotLate" | "behind" | "slow" | "wait">;

export function GiftBoxed({ tone, Icon, children, spin = false }: { tone: Tone; Icon: typeof Clock; children: ReactNode; spin?: boolean }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-snug" style={toneBox(tone)}>
      <Icon size={17} aria-hidden className={`mt-0.5 flex-shrink-0 ${spin ? "animate-spin" : ""}`} />
      <div className="min-w-0 flex-1 break-words text-ink">{children}</div>
    </div>
  );
}

/** Segundos que faltan para poder preguntar otra vez. Empieza de nuevo con cada respuesta. */
function useWait(answer: GiftFacts): number {
  const [state, setState] = useState({ answer, left: answer.wait ?? 0 });
  if (state.answer !== answer) setState({ answer, left: answer.wait ?? 0 });
  const running = state.left > 0;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setState((s) => ({ ...s, left: Math.max(0, s.left - 1) })), 1000);
    return () => clearInterval(t);
  }, [running, answer]);
  return state.left;
}

/** Vuelve a preguntarle a Fortnite, con la pausa que pide el servidor entre una vez y otra. */
export function CheckAgain({ answer, EN, busy, onRefresh, label }: { answer: GiftFacts; EN: boolean; busy: boolean; onRefresh: () => void; label: string }) {
  const left = useWait(answer);
  return (
    <button type="button" onClick={onRefresh} disabled={busy || left > 0} className="btn btn-secondary btn-sm mt-2.5 min-h-11">
      {busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <RefreshCw size={15} aria-hidden />}
      {/* La cuenta atrás se ve, pero no se lee en voz alta cada segundo. */}
      <span>{busy ? (EN ? "Checking…" : "Comprobando…") : left > 0 ? <><span aria-hidden>{EN ? `Check again in ${left} s` : `Vuelve a comprobar en ${left} s`}</span><span className="sr-only">{EN ? "You can check again in a few seconds" : "Puedes volver a comprobar en unos segundos"}</span></> : label}</span>
    </button>
  );
}

/** En qué va la amistad de Fortnite y qué le toca hacer. */
export function GiftNotice({ answer, EN, busy, onRefresh, paid = false, first = false, extra, late }: {
  answer: GiftFacts; EN: boolean; busy: boolean;
  /** «Ya los agregué»: vuelve a preguntarle a Fortnite. Sin esto no sale el botón. */
  onRefresh?: () => void;
  /** Ya pagó: no se le dice que puede pagar. */
  paid?: boolean;
  /** Sus regalos van a horas distintas: la del aviso es la del primero. */
  first?: boolean; extra?: ReactNode;
  /** Ya no da tiempo: esto va en vez de las cuentas que agregar. */
  late?: string;
}) {
  const add = needsAdd(answer), look = late ? { tone: "danger" as Tone, Icon: TriangleAlert } : add ? LOOK.not_added! : answer.slow ? LOOK.unavailable! : LOOK[answer.status] ?? { tone: "gray" as Tone, Icon: CircleHelp };
  const { text, more } = late ? { text: late, more: undefined } : giftSays(answer, EN, paid, first);
  const accounts = !late && add ? answer.accounts ?? [] : [], tip = late ? null : botsTip(answer, EN);
  const asks = onRefresh && !late && (add || noAnswer(answer));
  return (
    <GiftBoxed tone={look.tone} Icon={look.Icon}>
      <p className="font-semibold">{text}</p>
      {accounts.length > 0 && (
        <ul className="mt-2.5 grid gap-2 @md:grid-cols-2" aria-label={EN ? "Accounts to add in Fortnite" : "Cuentas para agregar en Fortnite"}>
          {accounts.slice(0, 4).map((a) => <li key={a}><CopyBox value={a} EN={EN} label={EN ? `Copy ${a}` : `Copiar ${a}`} /></li>)}
        </ul>
      )}
      {accounts.length > 1 && <p className="mt-1.5 text-[13px] text-muted">{EN ? "Better if you add them all: if one can't send it, another will." : "Mejor si agregas todas: si una no puede, otra sí."}</p>}
      {more && <p className="mt-1.5">{more}</p>}
      {extra}
      {tip && (
        <p className="mt-2 border-t border-line pt-2 text-[13px] text-muted">{tip}{" "}
          {/* En otra pestaña: no pierde lo que está comprando. */}
          <Link href="/games/fortnite?tab=bots" target="_blank" className="font-semibold text-primary underline underline-offset-2">{EN ? "See our bots" : "Ver nuestros bots"}</Link>
        </p>
      )}
      {asks && <CheckAgain answer={answer} EN={EN} busy={busy} onRefresh={onRefresh} label={add ? (EN ? "I've added it, check now" : "Ya la agregué, comprobar") : EN ? "Check again" : "Comprobar otra vez"} />}
    </GiftBoxed>
  );
}
