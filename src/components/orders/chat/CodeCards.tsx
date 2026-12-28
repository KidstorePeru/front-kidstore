"use client";
import { useState } from "react";
import { Check, Clock, Copy, ExternalLink, Link2, Lock, Ticket } from "lucide-react";
import { linkExpired, NITRO_RULES, NITRO_STEPS } from "@/lib/activationLink";
import { CLUB_REDEEM_URL, clubRedeemUrl } from "@/lib/club";
import { useMinute } from "@/lib/useServiceHours";

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    // Respaldo para navegadores sin permiso de portapapeles
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { return document.execCommand("copy"); } catch { return false; } finally { ta.remove(); }
  }
}

function useCopy(value: string) {
  const [copied, setCopied] = useState(false);
  return { copied, copy: async () => { if (await copyText(value)) { setCopied(true); setTimeout(() => setCopied(false), 1800); } } };
}

/** Dato para copiar (enlace, nombre del bot) con su botón. */
export function CopyBox({ value, EN, label, small = false }: { value: string; EN: boolean; label: string; small?: boolean }) {
  const { copied, copy } = useCopy(value);
  return (
    <span className="flex min-w-0 items-center gap-2 rounded-xl border border-dashed border-line-strong bg-page py-1 pl-3 pr-1 text-ink">
      <span className={`min-w-0 flex-1 break-all font-mono ${small ? "line-clamp-2 text-xs text-muted" : "text-[15px] font-bold tracking-wide"}`} translate="no">{value}</span>
      <button type="button" onClick={copy} aria-label={label} className="btn btn-ghost btn-sm flex-shrink-0 px-2.5">
        {copied ? <Check size={15} aria-hidden className="text-ok" /> : <Copy size={15} aria-hidden />}
        <span aria-live="polite">{copied ? (EN ? "Copied" : "Copiado") : (EN ? "Copy" : "Copiar")}</span>
      </button>
    </span>
  );
}

/** El código del Club, grande, con botones para copiarlo y canjearlo en kidstoreperu.net. El enlace lo lleva puesto: abrirlo
 *  no lo gasta (allá todavía hay que aceptar las condiciones y pulsar «Canjear»). */
export function ClubCodeBox({ code, EN }: { code: string; EN: boolean }) {
  const { copied, copy } = useCopy(code), url = clubRedeemUrl(code);
  return (
    <span className="flex flex-col gap-2">
      <span className="rounded-xl border border-dashed border-line-strong bg-page px-2 py-3.5 text-center font-mono text-[17px] font-bold tracking-wide text-ink [overflow-wrap:anywhere]" translate="no">{code}</span>
      <button type="button" onClick={copy} className="btn btn-secondary w-full">
        {copied ? <Check size={16} aria-hidden className="text-ok" /> : <Copy size={16} aria-hidden />}
        <span aria-live="polite">{copied ? (EN ? "Copied" : "Copiado") : (EN ? "Copy code" : "Copiar código")}</span>
      </button>
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-success w-full">
        <Ticket size={16} aria-hidden /> {EN ? "Redeem my code" : "Canjear mi código"} <ExternalLink size={14} aria-hidden />
      </a>
      <a href={url} target="_blank" rel="noopener noreferrer" className="mx-auto py-1 text-[13px] font-semibold text-primary underline underline-offset-2">{CLUB_REDEEM_URL}</a>
    </span>
  );
}

/** El título y los códigos de la tarjeta de su pedido (uno por cada Club que compró). */
export const clubReady = (EN: boolean, n: number) => n > 1 ? (EN ? "Your Crew codes are ready: redeem them" : "Tus códigos del Club están listos: canjéalos")
  : EN ? "Your Crew code is ready: redeem it" : "Tu código del Club está listo: canjéalo";
export const ClubCodes = ({ codes, EN }: { codes: string[]; EN: boolean }) => (
  <div className="flex flex-col gap-5">{codes.map((c) => <ClubCodeBox key={c} code={c} EN={EN} />)}</div>
);

/** El mensaje con el código, igual en el chat del cliente y en el del panel. */
export function ClubCard({ code, EN }: { code: string; EN: boolean }) {
  return (
    <span className="flex w-full flex-col gap-2.5 sm:w-[300px]">
      <span className="flex items-center gap-1.5 text-sm font-bold"><Ticket size={17} aria-hidden className="flex-shrink-0 text-primary" /> {EN ? "Your Fortnite Crew code" : "Tu código del Club de Fortnite"}</span>
      <ClubCodeBox code={code} EN={EN} />
      <span className="flex items-start gap-1.5 border-t border-line pt-2.5 text-[13px] leading-snug text-muted"><Lock size={14} aria-hidden className="mt-0.5 flex-shrink-0" /> {EN ? "It's valid until it's activated. Don't share it." : "Vale hasta que se active. No lo compartas."}</span>
    </span>
  );
}

/** Prueba de Discord Nitro: el link de activación con su botón, «Copiar» y los pasos. */
export function NitroCard({ url, at, EN }: { url: string; /** Cuándo se le envió. */ at: string; EN: boolean }) {
  const [urgent, ...rules] = NITRO_RULES[EN ? "EN" : "ES"];
  const expired = linkExpired(at, useMinute() ?? 0);
  return (
    <div className="flex w-full flex-col gap-3 sm:w-[320px]">
      <p className="flex items-center gap-1.5 text-sm font-bold"><Link2 size={16} aria-hidden className="flex-shrink-0 text-primary" /> {EN ? "Your link to activate Discord Nitro (3 months)" : "Tu link para activar Discord Nitro (3 meses)"}</p>
      {/* Morado de Discord, un punto más oscuro que el suyo para que el texto blanco se lea. */}
      <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="btn bg-[#4752C4] text-white hover:bg-[#3C45A5]">
        {EN ? "Activate my Nitro" : "Activar mi Nitro"} <ExternalLink size={15} aria-hidden />
      </a>
      <CopyBox value={url} EN={EN} label={EN ? "Copy link" : "Copiar link"} small />
      <p className="flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2 text-[13px] font-semibold text-warn"><Clock size={15} aria-hidden className="mt-0.5 flex-shrink-0" /> {!expired ? urgent : EN ? "It was valid for 24 hours, so it has probably expired. If you didn't activate it, write to us here." : "Valía 24 horas, así que es probable que ya haya vencido. Si no lo activaste, escríbenos aquí."}</p>
      <div>
        <p className="mb-1.5 text-[13px] font-bold">{EN ? "How to activate it" : "Cómo activarlo"}</p>
        <ol className="space-y-2 text-[13px] leading-snug">
          {NITRO_STEPS[EN ? "EN" : "ES"].map((s, i) => (
            <li key={i} className="flex gap-2">
              <span className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </div>
      <ul className="list-disc space-y-1 pl-4 text-[13px] leading-snug text-muted">
        {rules.map((r) => <li key={r}>{r}</li>)}
      </ul>
    </div>
  );
}
