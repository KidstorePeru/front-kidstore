"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BadgeCheck, MessagesSquare, Star } from "lucide-react";
import { coverCrop, isWide, prefetchFor } from "@/components/ui/GameCard";
import { LinkIcon, LinkVeil } from "@/components/ui/LinkPending";
import SearchBar from "@/components/ui/SearchBar";
import { SeasonChip, SeasonSky } from "@/seasons/decor";
import type { Game } from "@/types";
import type { User } from "@/context/AuthContext";
import { countLabel, type ReviewStats } from "@/lib/reviews";

/** Cuánto sube cada columna del mosaico: desfasadas y recortadas por el borde del bloque. */
const SHIFT = ["-translate-y-[76px]", "-translate-y-[18px]", "-translate-y-[124px]"];

export default function HomeHero({ EN, user, games, stats }: { EN: boolean; user: User | null; games: Game[]; stats: ReviewStats | null }) {
  const firstName = (user?.fullName || user?.username || "").trim().split(/\s+/)[0];
  const covers = games.slice(0, 12);

  return (
    <section data-theme="dark" className="season-hero relative z-20 border-b border-line text-ink" style={{ background: "var(--hero-bg)" }}>
      <div className="pointer-events-none absolute inset-0" aria-hidden style={{ background:
        "radial-gradient(760px 460px at 12% 0%, rgba(124,104,214,0.34), transparent 70%), radial-gradient(620px 420px at 92% 100%, rgba(224,138,80,0.10), transparent 70%)" }} />
      <SeasonSky variant="hero" />

      <div className="mx-auto grid max-w-[1400px] px-4 lg:min-h-[500px] lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10 lg:px-6 xl:grid-cols-[minmax(0,1fr)_540px] xl:gap-14">
        <div className="relative z-10 flex min-w-0 flex-col justify-center py-6 sm:py-10 lg:py-16">
          <div className="mb-3 empty:hidden"><SeasonChip /></div>
          {firstName && <p className="mb-1 text-[15px] font-semibold text-primary">{EN ? `Hi, ${firstName}` : `Hola, ${firstName}`}</p>}
          <h1 className="max-w-[620px] text-balance text-[29px] font-bold leading-[1.12] text-ink sm:text-[40px] lg:text-[46px] xl:text-[56px]">
            {EN ? "Top up your games in minutes" : "Recarga tus juegos en minutos"}
          </h1>
          <p className="mt-2.5 max-w-[540px] text-[15px] leading-normal text-muted sm:text-[17px] lg:mt-4">
            {EN ? "Pay with Yape, Plin or your bank in soles, and follow your order by chat."
                : "Paga en soles con Yape, Plin o tu banco y sigue tu pedido por chat."}
          </p>
          <div id="hero-search" className="mt-4 lg:mt-7"><SearchBar variant="hero" /></div>

          {/* Celular y tableta: los juegos más conocidos, a un toque */}
          <ul className="relative -mx-4 mt-5 flex gap-3 overflow-x-auto px-4 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
            {covers.slice(0, 10).map((g, i) => (
              <li key={g.slug} className="w-[78px] flex-shrink-0 sm:w-[96px]">
                <Link href={`/games/${g.slug}`} prefetch={prefetchFor(g)} className="block rounded-2xl text-center active:scale-95">
                  <span className="relative block overflow-hidden rounded-2xl ring-1 ring-white/10">
                    <Image src={g.image} alt="" width={96} height={96} loading={i < 5 ? "eager" : "lazy"} sizes={isWide(g) ? "171px" : "96px"}
                      className={`aspect-square w-full object-cover ${coverCrop(g)}`} />
                    <LinkVeil size={20} />
                  </span>
                  <span className="mt-1.5 line-clamp-2 text-xs font-semibold leading-tight text-ink">{g.name}</span>
                </Link>
              </li>
            ))}
            <li className="w-[78px] flex-shrink-0 sm:w-[96px]">
              <Link href="/games" className="block rounded-2xl text-center">
                <span className="flex aspect-square w-full items-center justify-center rounded-2xl bg-card text-primary ring-1 ring-white/10"><LinkIcon size={22}><ArrowRight size={22} aria-hidden /></LinkIcon></span>
                <span className="mt-1.5 block truncate text-xs font-semibold text-ink">{EN ? "All games" : "Ver todos"}</span>
              </Link>
            </li>
          </ul>

          <ul className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px] text-muted sm:text-sm lg:mt-7">
            {stats && stats.count > 0 && (
              <li>
                <Link href="/resenas" className="inline-flex min-h-8 items-center gap-1.5 hover:underline">
                  <Star size={16} className="text-star" fill="currentColor" aria-hidden />
                  <strong className="text-ink">{stats.avg.toFixed(1)}</strong><span className="sr-only">{EN ? "out of 5" : "de 5"}</span>
                  {countLabel(stats.count, EN)}
                </Link>
              </li>
            )}
            <li className="inline-flex items-center gap-1.5"><MessagesSquare size={16} className="text-primary" aria-hidden />{EN ? "Real people help you" : "Te atienden personas"}</li>
            {!user && <li className="inline-flex items-center gap-1.5"><BadgeCheck size={16} className="text-ok" aria-hidden />{EN ? "No account needed" : "Sin crear cuenta"}</li>}
          </ul>
        </div>

        {/* Computadora: mosaico de portadas. El desfase lo pone la columna; el recorte, este recuadro. */}
        <div className="relative z-10 hidden lg:block">
          <div className="absolute inset-y-0 -left-3 -right-3 overflow-hidden px-3">
            <div className="grid grid-cols-3 gap-4 xl:gap-5">
              {SHIFT.map((shift, col) => (
                <div key={col} className={`flex flex-col gap-4 xl:gap-5 ${shift}`}>
                  {covers.filter((_, i) => i % 3 === col).map((g) => (
                    <Link key={g.slug} href={`/games/${g.slug}`} prefetch={prefetchFor(g)} aria-label={g.name}
                      className="relative block aspect-[4/5] overflow-hidden rounded-[18px] bg-card shadow-float ring-1 ring-white/10 transition-transform duration-200 hover:-translate-y-1.5 hover:ring-2 hover:ring-primary focus-visible:ring-2">
                      <Image src={g.image} alt="" fill sizes={isWide(g) ? "(max-width: 1279px) 290px, 400px" : "(max-width: 1279px) 130px, 180px"} className="object-cover" />
                      <LinkVeil />
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
