"use client";
// La página de compra entera (plantilla): cabecera con la portada del juego, pasos a la izquierda y «Revisa y paga»
// pegado a la derecha en computadora. En el celular va todo en una columna: 1 → 2 → 3 → cómo funciona → reseñas.
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, Clock, CreditCard, Gamepad2, Gift, Globe2, Lock, PauseCircle, ShieldCheck, UserRound, Zap, type LucideIcon } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import { coverCrop } from "@/components/ui/GameCard";
import { usePreferences } from "@/context/PreferencesContext";
import { games } from "@/data";
import { introLine } from "@/lib/gameIntro";
import { hoursText } from "@/lib/serviceHours";
import OtherTopUps from "./OtherTopUps";
import { PurchaseTabs, type PurchaseTab } from "./PurchaseKit";

const ICONS = { fast: Zap, safe: ShieldCheck, lock: Lock, region: Globe2, gift: Gift, user: UserRound, pay: CreditCard, game: Gamepad2 } satisfies Record<string, LucideIcon>;
/** Ficha corta de la cabecera («En minutos», «Región Global»). */
export interface Fact { icon: keyof typeof ICONS; text: string }

/** «Sin contraseña» o cómo se envía el acceso: es lo primero que pregunta la gente. */
export const accessFact = (EN: boolean, viaChat: boolean, needs: boolean, what?: string): Fact => needs
  ? { icon: "lock", text: viaChat ? (EN ? "Encrypted access" : "Con acceso cifrado") : (EN ? "With account access" : "Con acceso a tu cuenta") }
  : { icon: "safe", text: what ? (EN ? `Just your ${what}, no password` : `Solo tu ${what}, sin contraseña`) : EN ? "No password" : "Sin contraseña" };

// Color propio de cada juego: solo un detalle de la cabecera (nunca texto).
const ACCENT: Record<string, string> = {
  "fortnite": "#38A6FF", "wild-rift": "#38BDF8", "marvel-rivals": "#FBD133", "pokemon-go": "#FFCB05", "roblox": "#F2392F",
  "genshin-impact": "#E8C67A", "zenless-zone-zero": "#D7F205", "honkai-star-rail": "#9DB2FF", "wuthering-waves": "#6FE0CF",
  "honor-of-kings": "#F0B94B", "team-fight-tactics": "#F5A93B", "league-of-legends": "#D9A941", "brawl-stars": "#FFC61A", "discord": "#7C88FF", "rocket-league": "#FF7F1F",
  "free-fire": "#FFA024", "mobile-legends": "#4FA6FF", "blood-strike": "#FF5140", "stumble-guys": "#3CCBFF", "tiktok": "#2FD6D0",
};
export interface GameRef { slug: string; name: string }
const cropOf = (slug: string) => coverCrop(games.find((g) => g.slug === slug));

/** Cabecera con identidad del juego. Siempre oscura (en los dos temas), para que la portada se luzca y el texto se lea. */
export function GameHeader({ EN, game, section, title, facts, rating = true, children }: {
  EN: boolean; game: GameRef; section: string; title: string; facts: Fact[]; rating?: boolean; children?: ReactNode;
}) {
  const accent = ACCENT[game.slug] ?? "#AA91FF";
  const cover = `/games/${game.slug}.jpg`;
  return (
    <header data-theme="dark" className="relative isolate overflow-hidden text-ink" style={{ background: "#140F22" }}>
      {/* La misma imagen pequeña de la portada, ampliada: no se descarga nada más. */}
      <Image src={cover} alt="" aria-hidden fill sizes="96px" className="-z-20 scale-125 object-cover opacity-80 blur-2xl saturate-150" />
      <div aria-hidden className="absolute inset-0 -z-10"
        style={{ background: `radial-gradient(70% 140% at 0% 0%, ${accent}40, transparent 70%), linear-gradient(90deg, rgba(16,11,28,.84), rgba(16,11,28,.66) 60%, rgba(16,11,28,.46))` }} />
      <div className="mx-auto max-w-[1200px] px-4 py-4 sm:py-6 lg:px-8">
        <nav aria-label={EN ? "Breadcrumb" : "Ruta"} className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-muted sm:mb-4">
          <Link href="/" className="hover:text-ink hover:underline">{EN ? "Home" : "Inicio"}</Link><ChevronRight size={13} aria-hidden />
          <Link href={`/games/${game.slug}`} className="hover:text-ink hover:underline">{game.name}</Link><ChevronRight size={13} aria-hidden />
          <span aria-current="page" className="text-ink">{section}</span>
        </nav>
        <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-x-5">
          <span className="relative block aspect-square w-full overflow-hidden rounded-2xl shadow-float sm:row-span-2 sm:self-center"
            style={{ boxShadow: `0 0 0 2px ${accent}, 0 12px 32px -8px rgba(0,0,0,.6)` }}>
            <Image src={cover} alt={game.name} fill sizes="96px" loading="eager" className={`object-cover ${cropOf(game.slug)}`} />
          </span>
          <h1 className="text-balance text-[22px] font-bold leading-[1.2] sm:self-end sm:text-[30px]">{title}</h1>
          <ul className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:self-start">
            {facts.map((f) => {
              const Icon = ICONS[f.icon];
              return (
                <li key={f.text} className="inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold leading-tight text-ink"
                  style={{ background: "#2C2540" }}>
                  <Icon size={14} aria-hidden style={{ color: accent }} />{f.text}
                </li>
              );
            })}
            {rating && <li className="inline-flex min-h-7 items-center empty:hidden"><ReviewBadge game={game.slug} EN={EN} href="#resenas" /></li>}
          </ul>
        </div>
        {children}
      </div>
    </header>
  );
}

export default function PurchasePage({ game, section, title, facts, tabs = [], activeTab, steps, how, summary, below, bar }: {
  game: GameRef; section: string; title: string; facts: Fact[];
  tabs?: PurchaseTab[]; activeTab?: string;
  /** Pasos 1 y 2. */
  steps: ReactNode; how: ReactNode;
  /** Paso 3 (OrderSummary) y, si hace falta, algo debajo. */
  summary: ReactNode; below?: ReactNode;
  /** Barra del celular: va después del pie. */
  bar: ReactNode;
}) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const withTabs = tabs.length > 1;
  return (
    <>
      <Navbar />
      <main style={{ background:"var(--bg)", minHeight:"100vh" }}>
        {withTabs && <PurchaseTabs tabs={tabs} active={activeTab ?? ""} />}
        <GameHeader EN={EN} game={game} section={section} title={title} facts={facts}>
          <div className="mt-3 space-y-1.5 text-[13px] leading-snug sm:pl-[116px] sm:text-sm">
            <p className="text-ink">{introLine(game.slug, activeTab, EN)}</p>
            <p className="flex items-start gap-1.5 text-muted">
              <Clock size={15} aria-hidden className="mt-px flex-shrink-0" />
              <span>{EN ? `Deliveries: ${hoursText(true)}. Outside those hours, your order waits until we open.`
                : `Entregas: ${hoursText(false)}. Fuera de ese horario, tu pedido espera a la apertura.`}</span>
            </p>
          </div>
        </GameHeader>
        <div className="mx-auto max-w-[1200px] px-3 py-4 sm:px-4 lg:px-8 lg:py-8">
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_368px] lg:gap-6">
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1 flex min-w-0 flex-col gap-4 lg:gap-6">{steps}</div>
              <div className="order-3 min-w-0">{how}</div>
              <div className="order-4 min-w-0 empty:hidden"><CustomerReviews EN={EN} game={game.slug} gameName={game.name} /></div>
            </div>
            <div className={`order-2 min-w-0 space-y-4 lg:sticky ${withTabs ? "lg:top-[176px]" : "lg:top-[124px]"}`}>
              {summary}
              {below}
            </div>
          </div>
          <OtherTopUps game={game.slug} className="mt-8 lg:mt-10" />
        </div>
      </main>
      <Footer />
      {bar}
    </>
  );
}

/** Sección que ahora no se vende (oculta en el panel o en el código): se dice, y se ofrece lo demás. Antes salía en blanco. */
export function Unavailable({ game, others = [] }: { game: GameRef; others?: PurchaseTab[] }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  return (
    <>
      <Navbar />
      <main style={{ background:"var(--bg)", minHeight:"70vh" }}>
        <div className="mx-auto flex max-w-[560px] flex-col items-center px-4 py-12 text-center sm:py-20">
          <span className="relative h-24 w-24 overflow-hidden rounded-2xl shadow-float">
            <Image src={`/games/${game.slug}.jpg`} alt="" fill sizes="96px" className={`object-cover ${cropOf(game.slug)}`} />
            <span className="absolute inset-0 flex items-center justify-center" style={{ background: "rgba(16,11,28,.62)" }}>
              <PauseCircle size={34} aria-hidden style={{ color: "#fff" }} />
            </span>
          </span>
          <h1 className="mt-6 text-balance text-2xl font-bold text-ink sm:text-3xl">{EN ? "Not available right now" : "No disponible por ahora"}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-muted">
            {others.length
              ? (EN ? `We've paused this section of ${game.name}. These other options are available:` : `Tenemos en pausa esta sección de ${game.name}. Estas otras sí están disponibles:`)
              : (EN ? `We've paused ${game.name}. Meanwhile, you can see the rest of the games.` : `Tenemos ${game.name} en pausa. Mientras tanto, puedes ver los demás juegos.`)}
          </p>
          {others.length > 0 && (
            <ul className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
              {others.map(({ id, label, href, icon: Icon }) => (
                <li key={id} className={others.length % 2 && others.length > 1 ? "sm:last:col-span-2" : others.length === 1 ? "sm:col-span-2" : undefined}>
                  <Link href={href} className="btn btn-secondary w-full justify-between">
                    <span className="flex items-center gap-2">{Icon && <Icon size={17} aria-hidden className="text-primary" />}{label}</span>
                    <ArrowRight size={16} aria-hidden className="text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/games" className="btn btn-ghost mt-4"><ArrowLeft size={16} aria-hidden /> {EN ? "All games" : "Todos los juegos"}</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
