"use client";
// Aviso de la web automática de Fortnite (kidstoreperu.net): pavos, packs y regalos con
// entrega automática 24/7, sin contactar a nadie y sin dar la contraseña.
// Los enlaces llevan utm_* para ver en las estadísticas de .net cuántos llegan desde aquí.
import { ArrowUpRight, Zap } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

const NET = "https://www.kidstoreperu.net";

/** Enlace a kidstoreperu.net marcando desde qué parte de esta web se llegó. */
export function netUrl(path: string, campaign: string): string {
  const q = new URLSearchParams({ utm_source: "kidstoreperu.com", utm_medium: "referral", utm_campaign: campaign });
  return `${NET}${path}?${q}`;
}

type Variant = "banner" | "card";

export default function NetPromo({ variant = "banner", path = "/", campaign }: {
  variant?: Variant; path?: string; campaign: string;
}) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const href = netUrl(path, campaign);

  const title = EN ? "Want it instantly, any time?" : "¿Lo quieres al instante y a cualquier hora?";
  const text = EN
    ? "On KidStorePeru.net, V-Bucks, packs and gifts are delivered automatically 24/7 — no waiting for anyone and no password."
    : "En KidStorePeru.net los pavos, packs y regalos se entregan solos, 24/7: sin esperar a nadie y sin dar tu contraseña.";
  const cta = EN ? "Go to KidStorePeru.net" : "Ir a KidStorePeru.net";

  if (variant === "card") {
    return (
      <a href={href} target="_blank" rel="noopener"
        className="group flex items-start gap-3 rounded-2xl p-4 transition-colors"
        style={{ background:"color-mix(in srgb, var(--primary) 6%, var(--card))", border:"1px solid color-mix(in srgb, var(--primary) 30%, var(--border))" }}>
        <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}><Zap size={18} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold" style={{ color:"var(--text)" }}>
            {EN ? "Automatic delivery 24/7" : "Entrega automática 24/7"}
          </span>
          <span className="block text-xs mt-0.5 leading-relaxed" style={{ color:"var(--text-muted)" }}>
            {EN ? "Buy on KidStorePeru.net without waiting and without giving your password."
                : "Compra en KidStorePeru.net sin esperar y sin dar tu contraseña."}
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-bold mt-1.5 group-hover:underline" style={{ color:"var(--primary)" }}>
            {cta} <ArrowUpRight size={14} />
          </span>
        </span>
      </a>
    );
  }

  return (
    <div className="rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
      style={{ background:"color-mix(in srgb, var(--primary) 6%, var(--card))", border:"1px solid color-mix(in srgb, var(--primary) 30%, var(--border))" }}>
      <span className="hidden sm:flex w-11 h-11 rounded-xl items-center justify-center flex-shrink-0"
        style={{ background:"var(--primary)", color:"var(--on-primary)" }}><Zap size={22} /></span>
      <div className="flex-1 min-w-0">
        <p className="text-base font-bold" style={{ color:"var(--text)" }}>
          <Zap size={16} className="sm:hidden inline -mt-0.5 mr-1" style={{ color:"var(--primary)" }} />{title}
        </p>
        <p className="text-sm mt-0.5 leading-relaxed" style={{ color:"var(--text-muted)" }}>{text}</p>
      </div>
      <a href={href} target="_blank" rel="noopener"
        className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl text-sm font-bold whitespace-nowrap transition-all hover:brightness-110"
        style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
        {cta} <ArrowUpRight size={16} />
      </a>
    </div>
  );
}
