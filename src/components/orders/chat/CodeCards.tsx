"use client";
import { useState } from "react";
import { Check, Clock, Copy, ExternalLink, Link2, Ticket } from "lucide-react";
import { linkExpired, NITRO_RULES, NITRO_STEPS } from "@/lib/activationLink";
import { clubRedeemUrl } from "@/lib/club";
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

/** Dato para copiar (código, enlace, nombre del bot) con su botón. */
export function CopyBox({ value, EN, label, small = false, iconOnly = false }: { value: string; EN: boolean; label: string; small?: boolean; /** Dentro de una burbuja: el código manda y el botón va solo con el icono. */ iconOnly?: boolean }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (await copyText(value)) { setCopied(true); setTimeout(() => setCopied(false), 1800); }
  }
  return (
    <span className="flex min-w-0 items-center gap-2 rounded-xl border border-dashed border-line-strong bg-page py-1 pl-3 pr-1 text-ink">
      <span className={`min-w-0 flex-1 break-all font-mono ${small ? "line-clamp-2 text-xs text-muted" : "text-[15px] font-bold tracking-wide"}`} translate="no">{value}</span>
      <button type="button" onClick={copy} aria-label={label} className={`btn btn-ghost flex-shrink-0 ${iconOnly ? "btn-icon" : "btn-sm px-2.5"}`}>
        {copied ? <Check size={15} aria-hidden className="text-ok" /> : <Copy size={15} aria-hidden />}
        <span aria-live="polite" className={iconOnly ? "sr-only" : undefined}>{copied ? (EN ? "Copied" : "Copiado") : (EN ? "Copy" : "Copiar")}</span>
      </button>
    </span>
  );
}

/** El código del Club con botones para copiarlo y canjearlo en kidstoreperu.net. */
export function ClubCodeBox({ code, EN, iconOnly }: { code: string; EN: boolean; iconOnly?: boolean }) {
  return (
    <span className="flex flex-col gap-2">
      <CopyBox value={code} EN={EN} iconOnly={iconOnly} label={EN ? "Copy code" : "Copiar código"} />
      <a href={clubRedeemUrl(code)} target="_blank" rel="noopener noreferrer" className="btn btn-success">
        <Ticket size={16} aria-hidden /> {EN ? "Redeem my code" : "Canjear mi código"} <ExternalLink size={14} aria-hidden />
      </a>
    </span>
  );
}

export function ClubCard({ code, EN }: { code: string; EN: boolean }) {
  return (
    <span className="flex w-full flex-col gap-2 sm:w-[300px]">
      <span className="flex items-center gap-1.5 text-sm font-bold"><Ticket size={16} aria-hidden className="text-primary" /> {EN ? "Your Fortnite Crew code" : "Tu código del Club de Fortnite"}</span>
      <ClubCodeBox code={code} EN={EN} iconOnly />
      <span className="text-[13px] text-muted">{EN ? "It's valid until it's activated. Don't share it." : "Vale hasta que se active. No lo compartas."}</span>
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
