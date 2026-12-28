"use client";
// Página de compra → regalos de la tienda de Fortnite: ANTES de pagar se le dice si ya se lo podemos enviar, a quién tiene que
// agregar y cuándo saldría (lib/giftCheck.ts). Aquí mismo se corrige el usuario. Con los regalos automáticos apagados no se ve.
import { useMemo, useState } from "react";
import { Gift, Loader2, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { type CartItem, useCart } from "@/context/CartContext";
import { CheckAgain, GiftBoxed, GiftNotice } from "@/components/purchase/GiftNotice";
import { isBlank, typed } from "@/components/purchase/typed";
import { whatsappLink } from "@/config/site";
import { useGiftChecks, type GiftChecks } from "@/hooks/useGiftChecks";
import {
  badName, GIFT_NAMES, giftPlatformLabel, giftPlatformOf, lateBlock, lateItem, lateReason, lateShort, lateTitle, nameProblem, noneSays, noticeKey, partIsLate, type GiftAnswer, type GiftGroup, type GiftPlatform,
} from "@/lib/giftCheck";
import { isShopGift } from "./itemDetails";

interface Line extends GiftGroup { items: CartItem[] }
export interface GiftLines {
  lines: Line[]; checks: GiftChecks;
  /** Por qué no se puede comprar esa línea ("" = sí se puede), para marcarla en el resumen. */
  problem: (i: CartItem) => string;
  /** Qué tiene que arreglar antes de pagar ("" = nada). */
  blocked: string;
  /** Avisos que debe leer antes de pagar, con lo que dicen ahora: si aparece uno nuevo al pulsar el botón, primero lo ve. */
  notices: string[];
}

export function useGiftLines(items: CartItem[], EN: boolean): GiftLines {
  const lines = useMemo(() => {
    const by = new Map<string, Line>();
    for (const i of items) {
      const player = (i.orderData?.user ?? "").trim();
      if (!isShopGift(i) || !/^v2:\//i.test(i.slug) || !player) continue;
      const platform = giftPlatformOf(i.orderData?.platform), key = `${platform}|${player.toLowerCase()}`;
      const g = by.get(key) ?? { player, platform, offers: [], items: [] };
      g.offers.push(i.slug); g.items.push(i);
      by.set(key, g);
    }
    return [...by.values()];
  }, [items]);
  const groups = useMemo(() => lines.map(({ player, platform, offers }) => ({ player, platform, offers })), [lines]);
  const checks = useGiftChecks(groups);
  const problem = (i: CartItem) => {
    const line = lines.find((l) => l.items.includes(i)), a = line && checks.of(line);
    if (!line || !a) return "";
    if (badName(a)) return EN ? "Check your Fortnite username" : "Revisa tu usuario de Fortnite";
    const late = lateItem(a, i.slug);
    return late ? lateShort(late, EN) : "";
  };
  let blocked = "";
  for (const l of lines) {
    const a = checks.of(l);
    if (blocked || !a) continue;
    if (badName(a)) blocked = EN ? "Fix your Fortnite username before paying." : "Corrige tu usuario de Fortnite antes de pagar.";
    else {
      const late = l.items.find((i) => lateItem(a, i.slug));
      if (late) blocked = lateBlock(lateItem(a, late.slug)!, late.name, EN);
    }
  }
  return { lines, checks, problem, blocked, notices: lines.flatMap((l) => { const key = noticeKey(checks.of(l), l.offers); return key ? [`${l.platform}|${l.player.toLowerCase()}|${key}`] : []; }) };
}

export const GIFT_STATUS_ID = "gift-status";

export default function GiftStatus({ gifts, EN, onRemove, className = "" }: { gifts: GiftLines; EN: boolean; onRemove: (i: CartItem) => void; className?: string }) {
  const shown = gifts.lines.map((line) => ({ line, answer: gifts.checks.of(line) })).filter((x): x is { line: Line; answer: GiftAnswer } => !!x.answer && !x.answer.offline);
  if (!shown.length) return null;
  return (
    <section id={GIFT_STATUS_ID} tabIndex={-1} aria-labelledby="gift-status-title" className={`panel scroll-mt-28 space-y-4 p-4 outline-none sm:p-5 ${className}`}>
      <h2 id="gift-status-title" className="flex items-center gap-2 text-base font-bold text-ink"><Gift size={19} aria-hidden className="text-primary" /> {shown.length > 1 ? (EN ? "How you'll get your gifts" : "Cómo recibirás tus regalos") : EN ? "How you'll get your gift" : "Cómo recibirás tu regalo"}</h2>
      {shown.map(({ line, answer }) => <Player key={`${line.platform}|${line.player.toLowerCase()}`} line={line} answer={answer} gifts={gifts} EN={EN} onRemove={onRemove} />)}
    </section>
  );
}

function Player({ line, answer, gifts, EN, onRemove }: { line: Line; answer: GiftAnswer; gifts: GiftLines; EN: boolean; onRemove: (i: CartItem) => void }) {
  const { items, restoreCart } = useCart();
  // Si la cuenta no acepta regalos, es por todos los objetos: se dice una vez.
  const wrong = badName(answer), all = line.items.flatMap((i) => { const v = lateItem(answer, i.slug); return v ? [{ i, v }] : []; }), off = all.find(({ v }) => v.reason === "off")?.v, late = all.filter(({ v }) => v.reason !== "off");
  // No le llega nada: se muestra lo que dice el panel de regalos y, después, por qué cada uno.
  const none = noneSays(answer, line.offers, EN);
  const [edit, setEdit] = useState<{ player: string; platform: GiftPlatform } | null>(null);
  const form = edit ?? (wrong ? { player: line.player, platform: line.platform } : null), busy = gifts.checks.busy(line);
  const same = !!form && form.player.trim() === line.player && form.platform === line.platform;
  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form || same || isBlank(form.player)) return;
    restoreCart(items.map((i) => (line.items.includes(i) ? { ...i, orderData: { ...i.orderData, user: form.player.trim(), platform: form.platform } } : i)));
    setEdit(null);
  }
  const uid = `gift-user-${line.offers[0]}`;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="min-w-0 text-sm text-muted">{EN ? "For " : "Para "}<b className="text-ink [overflow-wrap:anywhere]">{line.player}</b>{` · ${giftPlatformLabel(line.platform)}`}{gifts.lines.length > 1 && <span className="block text-[13px]">{line.items.map((i) => i.name).join(", ")}</span>}</p>
        {!form && <button type="button" onClick={() => setEdit({ player: line.player, platform: line.platform })} className="btn btn-ghost btn-sm -mr-2 min-h-11"><Pencil size={14} aria-hidden /> {EN ? "Change" : "Cambiar"}</button>}
      </div>
      <div aria-live="polite" className="@container space-y-3">
        {wrong ? <GiftBoxed tone="danger" Icon={TriangleAlert}>{nameProblem(answer, line.player, line.platform, EN)}</GiftBoxed>
          : off ? (
            <GiftBoxed tone="danger" Icon={TriangleAlert}>
              <p><strong>{late.length ? lateTitle(off, EN) : none || lateTitle(off, EN)}</strong> {(late.length > 0 || !none) && lateReason(off, EN)}</p>
              <CheckAgain answer={answer} EN={EN} busy={busy} onRefresh={() => gifts.checks.refresh(line)} label={EN ? "I've turned it on, check now" : "Ya la activé, comprobar"} />
            </GiftBoxed>)
          : late.length < line.items.length ? !partIsLate(answer, line.offers) && <GiftNotice answer={answer} EN={EN} busy={busy} onRefresh={() => gifts.checks.refresh(line)} />
          : none && late.length > 1 && <p className="text-sm font-semibold text-ink">{none}</p>}
        {!wrong && late.map(({ i, v }) => (
          <GiftBoxed key={i.slug} tone="danger" Icon={TriangleAlert}>
            <p><strong>{line.items.length === 1 && none ? none : lateTitle(v, EN, i.name)}</strong> {!(line.items.length === 1 && none && v.reason === "gone") && lateReason(v, EN, line.items.length > 1)}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <button type="button" onClick={() => onRemove(i)} className="btn btn-secondary btn-sm min-h-11"><Trash2 size={15} aria-hidden /> {EN ? "Remove it" : "Quitarlo"}</button>
              {v.reason === "leaves" && answer.status === "not_added" && (
                <a href={whatsappLink(EN ? `Hi! I added one of your Fortnite accounts more than 48 hours ago. My username is ${line.player} and I want “${i.name}”.` : `¡Hola! Agregué a una de sus cuentas de Fortnite hace más de 48 horas. Mi usuario es ${line.player} y quiero «${i.name}».`)}
                  target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-2">{EN ? "Did you add us over 48 hours ago? Message us" : "¿Nos agregaste hace más de 48 horas? Escríbenos"}</a>
              )}
            </div>
          </GiftBoxed>
        ))}
      </div>
      {form && (
        <form onSubmit={save} className="space-y-3 rounded-xl border border-line p-3.5">
          <div>
            <label htmlFor={uid} className="mb-1.5 block text-sm font-semibold text-ink">{EN ? "Fortnite username" : "Usuario de Fortnite"}</label>
            <input id={uid} value={form.player} maxLength={40} autoComplete="off" spellCheck={false} aria-invalid={wrong && same}
              onChange={(e) => setEdit({ ...form, player: typed(e.target.value) })} className="field w-full" />
          </div>
          <div role="group" aria-label={EN ? "Which platform is that name from?" : "¿De qué plataforma es ese nombre?"} className="flex flex-wrap gap-2">
            {GIFT_NAMES.map((p) => (
              <button key={p.id} type="button" aria-pressed={form.platform === p.id} onClick={() => setEdit({ ...form, platform: p.id })}
                className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold ${form.platform === p.id ? "border-primary bg-primary-soft text-ink" : "border-line text-muted"}`}>{p.label}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || same || isBlank(form.player)} className="btn btn-primary btn-sm min-h-11">{busy && <Loader2 size={15} aria-hidden className="animate-spin" />}{EN ? "Save and check" : "Guardar y comprobar"}</button>
            {edit && !wrong && <button type="button" onClick={() => setEdit(null)} className="btn btn-ghost btn-sm min-h-11">{EN ? "Cancel" : "Cancelar"}</button>}
          </div>
        </form>
      )}
    </div>
  );
}
