"use client";
// Inicio (rediseño dic 2026): cabecera corta (sin carrusel de imágenes grandes) → elige tu juego
// (con filtro por categoría) → ofertas → cómo comprar → reseñas reales con barras → seguir mi pedido.
// Sirve igual para invitados y para quien inició sesión (saludo y "Mis pedidos").
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CreditCard, Gamepad2, MessageCircle, PackageSearch, Search, ShieldCheck, UserPlus, Zap } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import OffersSection from "@/components/home/OffersSection";
import HomeReviews from "@/components/home/HomeReviews";
import GameCard from "@/components/ui/GameCard";
import Reveal from "@/components/ui/Reveal";
import { games, categories } from "@/data";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useAuth } from "@/context/AuthContext";
import { gameKey } from "@/config/visibility";
import { SeasonChip, SeasonSky } from "@/seasons/decor";
import { useReviews } from "@/lib/reviews";

const GRID = "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4";

export default function HomePageClient() {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const { isVisible } = useVisibility();
  const { user } = useAuth();
  const [cat, setCat] = useState("todos");

  const visibleGames = games.filter((g) => isVisible(gameKey(g.slug)));
  const popular = visibleGames.filter((g) => g.popular).slice(0, 6);
  const cats = categories.filter((c) => visibleGames.some((g) => g.category === c.slug));
  const shown = cat === "todos" ? visibleGames : visibleGames.filter((g) => g.category === cat);
  const firstName = user ? (user.fullName || user.username || "").split(" ")[0] : "";

  return (
    <>
      <Navbar />
      <main style={{ background: "var(--bg)", minHeight: "60vh" }}>
        <Hero EN={EN} firstName={firstName} loggedIn={!!user} popular={popular} gameCount={visibleGames.length} />

        <div className="max-w-[1400px] mx-auto px-4 lg:px-6 pb-16">
          {/* ── Elige tu juego ── */}
          <section id="juegos" className="py-8 season-section scroll-mt-32">
            <div className="flex items-end justify-between gap-3 flex-wrap mb-4">
              <h2 className="section-title">{EN ? "Choose your game" : "Elige tu juego"}</h2>
              <Link href="/games" className="arrow-link text-xs font-semibold hover:opacity-80" style={{ color: "var(--primary)" }}>
                {EN ? "See all" : "Ver todos"} <span>→</span>
              </Link>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1" style={{ scrollbarWidth: "none" }} role="tablist"
              aria-label={EN ? "Filter by category" : "Filtrar por categoría"}>
              <CatChip on={cat === "todos"} onClick={() => setCat("todos")}>{EN ? "All" : "Todos"} <small>({visibleGames.length})</small></CatChip>
              {cats.map((c) => (
                <CatChip key={c.slug} on={cat === c.slug} onClick={() => setCat(c.slug)}>
                  <span aria-hidden>{c.icon}</span> {EN ? c.nameEN : c.name}
                </CatChip>
              ))}
            </div>
            <div className={GRID}>
              {shown.map((game, i) => (
                <Reveal key={game.id} delay={(i % 6) * 45}>
                  <GameCard game={game} />
                </Reveal>
              ))}
            </div>
          </section>

          {/* ── Ofertas destacadas ── */}
          <Reveal>
            <OffersSection />
          </Reveal>

          {/* ── Cómo comprar ── */}
          <HowToBuy EN={EN} />

          {/* ── Reseñas reales (5-4-3-2-1) ── */}
          <HomeReviews EN={EN} />

          {/* ── Seguir mi pedido / mi cuenta ── */}
          <TrackBand EN={EN} loggedIn={!!user} />
        </div>
      </main>
      <Footer showExtras />
    </>
  );
}

function Hero({ EN, firstName, loggedIn, popular, gameCount }: {
  EN: boolean; firstName: string; loggedIn: boolean; popular: typeof games; gameCount: number;
}) {
  const reviews = useReviews({ limit: 1 });
  const rating = reviews && reviews.stats.count > 0 ? reviews.stats : null;
  return (
    <section className="relative overflow-hidden season-hero" style={{ borderBottom: "1px solid var(--border)" }}>
      <div className="absolute inset-0 pointer-events-none" aria-hidden
        style={{ background: "radial-gradient(900px 380px at 15% 0%, color-mix(in srgb, var(--primary) 16%, transparent), transparent 70%)" }} />
      <SeasonSky variant="hero" />
      <div className="relative max-w-[1400px] mx-auto px-4 lg:px-6 py-8 lg:py-12 grid lg:grid-cols-[minmax(0,1fr)_480px] gap-8 items-center">
        <div>
          <div className="mb-3 empty:hidden"><SeasonChip /></div>
          {firstName && (
            <p className="text-sm font-semibold mb-1" style={{ color: "var(--primary)" }}>{EN ? `Hi, ${firstName} 👋` : `Hola, ${firstName} 👋`}</p>
          )}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight" style={{ color: "var(--text)" }}>
            {EN ? "Top-ups for your games, fast and safe" : "Recargas para tus juegos, rápidas y seguras"}
          </h1>
          <p className="text-base mt-3 max-w-xl" style={{ color: "var(--text-muted)" }}>
            {EN
              ? `V-Bucks, Robux, Genesis Crystals and more for ${gameCount} games. Pay in soles or dollars and get it in minutes.`
              : `Pavos, Robux, Cristales y más para ${gameCount} juegos. Paga en soles o dólares y recíbelo en minutos.`}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href="#juegos" className="btn-primary inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold">
              <Gamepad2 size={17} /> {EN ? "Choose your game" : "Elige tu juego"}
            </a>
            <Link href={loggedIn ? "/profile?tab=pedidos" : "/mi-pedido"}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold"
              style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)" }}>
              <PackageSearch size={17} /> {loggedIn ? (EN ? "My orders" : "Mis pedidos") : (EN ? "Track my order" : "Seguir mi pedido")}
            </Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" style={{ color: "var(--text-muted)" }}>
            <li className="flex items-center gap-1.5"><Zap size={15} className="text-yellow-500" />{EN ? "Fast delivery" : "Entrega rápida"}</li>
            <li className="flex items-center gap-1.5"><ShieldCheck size={15} className="text-green-500" />{EN ? "Secure payment" : "Pago seguro"}</li>
            <li className="flex items-center gap-1.5"><MessageCircle size={15} style={{ color: "var(--primary)" }} />{EN ? "Human support" : "Atención por personas reales"}</li>
            {rating && (
              <li>
                <Link href="/resenas" className="flex items-center gap-1.5 hover:underline">
                  <span style={{ color: "#F59E0B" }}>★</span>
                  <strong style={{ color: "var(--text)" }}>{rating.avg.toFixed(1)}</strong>
                  {EN ? `(${rating.count} reviews)` : `(${rating.count} reseñas)`}
                </Link>
              </li>
            )}
          </ul>
        </div>

        {/* Lo más pedido: accesos directos pequeños (sin imagen gigante) */}
        <div className="hidden sm:block">
          <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: "var(--text-subtle)" }}>{EN ? "Most popular" : "Lo más pedido"}</p>
          <div className="grid grid-cols-3 gap-3">
            {popular.map((g) => (
              <Link key={g.slug} href={`/games/${g.slug}`} className="group rounded-xl overflow-hidden lift"
                style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                <span className="relative block aspect-[4/3] overflow-hidden">
                  <Image src={g.image} alt="" fill sizes="160px" className="object-cover transition-transform duration-300 group-hover:scale-105" />
                </span>
                <span className="block px-2.5 py-2 text-xs font-bold truncate" style={{ color: "var(--text)" }}>{g.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function CatChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} role="tab" aria-selected={on}
      className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors [&_small]:font-normal [&_small]:opacity-70"
      style={on
        ? { background: "var(--primary)", color: "var(--on-primary, #fff)", border: "1px solid var(--primary)" }
        : { background: "var(--card)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
      {children}
    </button>
  );
}

function HowToBuy({ EN }: { EN: boolean }) {
  const steps = [
    { icon: <Search size={20} />, title: EN ? "Choose your top-up" : "Elige tu recarga",
      text: EN ? "Pick the game and the amount. You don't need an account." : "Elige el juego y la cantidad. No necesitas crear una cuenta." },
    { icon: <CreditCard size={20} />, title: EN ? "Pay and send your receipt" : "Paga y envía tu comprobante",
      text: EN ? "Yape, Plin and more. Our team checks it in minutes." : "Yape, Plin y más. Nuestro equipo lo revisa en minutos." },
    { icon: <PackageSearch size={20} />, title: EN ? "Get it and follow your order" : "Recíbelo y sigue tu pedido",
      text: EN ? "We let you know at every step until it's delivered." : "Te avisamos en cada paso hasta la entrega." },
  ];
  return (
    <section id="como-comprar" className="py-8 season-section scroll-mt-32">
      <h2 className="section-title mb-5">{EN ? "How to buy" : "Cómo comprar"}</h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="rounded-2xl p-5 flex gap-4" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
            <span className="relative w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--primary) 14%, transparent)", color: "var(--primary)" }}>
              {s.icon}
              <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center"
                style={{ background: "var(--primary)", color: "var(--on-primary, #fff)" }}>{i + 1}</span>
            </span>
            <span>
              <span className="block text-sm font-bold" style={{ color: "var(--text)" }}>{s.title}</span>
              <span className="block text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TrackBand({ EN, loggedIn }: { EN: boolean; loggedIn: boolean }) {
  return (
    <section className="mt-6 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between"
      style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
      <div>
        <p className="text-base font-bold" style={{ color: "var(--text)" }}>
          {loggedIn ? (EN ? "Your orders and chats, in one place" : "Tus pedidos y chats, en un solo lugar")
                    : (EN ? "Already ordered?" : "¿Ya hiciste un pedido?")}
        </p>
        <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>
          {loggedIn
            ? (EN ? "Check the status of each order and talk to us from your profile." : "Revisa el estado de cada pedido y escríbenos desde tu perfil.")
            : (EN ? "Use the link we emailed you, or ask for it again with your email. With an account, all your orders are saved."
                  : "Usa el enlace que te enviamos al correo, o pídelo de nuevo con tu correo. Con una cuenta, todos tus pedidos quedan guardados.")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 flex-shrink-0">
        {loggedIn ? (
          <Link href="/profile?tab=pedidos" className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold">
            {EN ? "My orders" : "Mis pedidos"} <ArrowRight size={15} />
          </Link>
        ) : (
          <>
            <Link href="/mi-pedido" className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold">
              <PackageSearch size={16} /> {EN ? "Track my order" : "Seguir mi pedido"}
            </Link>
            <Link href="/register" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)" }}>
              <UserPlus size={16} /> {EN ? "Create account" : "Crear cuenta"}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
