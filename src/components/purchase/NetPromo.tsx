"use client";
// Aviso de la web automática de Fortnite (kidstoreperu.net), antes de comprar. `strip`: regalos de la tienda, en una
// tira corta (inmediatos solo si ya tiene a uno de nuestros bots hace 48 h; las dos webs comparten los bots). `card`: pavos,
// paquetes y Club, que van directo a su cuenta sin bot (no se muestra con Región Ucrania: esa web no dice si la atiende).
// Los enlaces llevan utm_* para ver en las estadísticas de .net cuántos llegan desde aquí.
import { ArrowUpRight, Zap } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

const NET = "https://www.kidstoreperu.net";

/** Enlace a kidstoreperu.net marcando desde qué parte de esta web se llegó. */
export function netUrl(path: string, campaign: string): string {
  const q = new URLSearchParams({ utm_source: "kidstoreperu.com", utm_medium: "referral", utm_campaign: campaign });
  return `${NET}${path}?${q}`;
}

type Variant = "strip" | "card";

export default function NetPromo({ variant = "strip", path = "/", campaign, club = false }: {
  variant?: Variant; path?: string; campaign: string;
  /** La del Club: quien compra otro con uno activo pierde el nuevo, así que se avisa. */
  club?: boolean;
}) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const href = netUrl(path, campaign);

  const cta = EN ? "Go to KidStorePeru.net" : "Ir a KidStorePeru.net";

  if (variant === "card") {
    return (
      <a href={href} target="_blank" rel="noopener"
        className="group flex items-start gap-3 rounded-2xl bg-card p-4 shadow-soft ring-1 ring-line transition-colors hover:bg-card-hover hover:ring-primary">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Zap size={19} aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-ink">{EN ? "Automatic delivery 24/7" : "Entrega automática 24/7"}</span>
          <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">
            {club
              ? (EN ? "On KidStorePeru.net, once your balance is loaded, you activate the Crew at any hour without giving your password. If you already have one, wait until it ends."
                    : "En KidStorePeru.net, con saldo cargado, activas el Club a cualquier hora y sin dar tu contraseña. Si ya tienes uno activo, espera a que termine.")
              : (EN ? "On KidStorePeru.net, once your balance is loaded, you can buy at any hour without giving your password."
                    : "En KidStorePeru.net, con saldo cargado, compras a cualquier hora y sin dar tu contraseña.")}
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold text-primary group-hover:underline">
            {cta} <ArrowUpRight size={15} aria-hidden />
          </span>
        </span>
      </a>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener"
      className="group flex items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left ring-1 ring-line transition-colors hover:bg-card-hover hover:ring-primary">
      <Zap size={20} aria-hidden className="flex-shrink-0 text-primary" />
      <span className="min-w-0 flex-1 text-[13px] leading-snug text-muted sm:text-sm">
        <strong className="font-bold text-ink">{EN ? "Added one of our bots at least 48 h ago?" : "¿Ya tienes a uno de nuestros bots hace 48 h o más?"}</strong>{" "}
        {EN ? "On KidStorePeru.net, with your balance loaded, you get your gift right away, at any hour and with no password."
            : "En KidStorePeru.net, con saldo cargado, recibes tu regalo al instante, a cualquier hora y sin contraseña."}
      </span>
      <span className="hidden flex-shrink-0 items-center gap-1 text-sm font-bold text-primary group-hover:underline sm:inline-flex">{cta} <ArrowUpRight size={16} aria-hidden /></span>
      <ArrowUpRight size={18} aria-hidden className="flex-shrink-0 text-primary sm:hidden" />
    </a>
  );
}
