"use client";
// Página principal de Fortnite (/games/fortnite): cabecera del juego + pestañas.
//   ?tab=tienda (por defecto) → tienda diaria.
//   ?tab=bots                 → IDs de nuestros bots para agregar como amigo.
// Pavos, paquetes y pases tienen su propia página (/games/fortnite/<pestaña>).
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Shield, Star, Zap } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import NetPromo from "@/components/purchase/NetPromo";
import FortniteShop from "@/components/game/fortnite-shop/FortniteShop";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useT } from "@/i18n";
import { SeasonSky } from "@/seasons/decor";
import {
  BotList, FORTNITE_OWN_PAGES, FortniteHeader, FortniteTabs, InfoList, fortniteTabHref, getTabs,
} from "@/components/game/FortnitePurchaseParts";

const SLUG = "fortnite";

// ─── AGREGAR BOTS ─────────────────────────────────────────
function TabBots({ EN }: { EN: boolean }) {
  return (
    <div className="max-w-3xl mx-auto">
      <FortniteHeader
        title={EN ? "Add one of our bots" : "Agrega a uno de nuestros bots"}
        line={EN ? "You need it for passes and Item Shop gifts: Epic only allows gifts after 48 h of friendship."
                 : "Lo necesitas para los pases y los regalos de la Tienda: Epic solo permite regalos tras 48 h de amistad."} />
      <div className="rounded-2xl p-4 sm:p-5" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
        <BotList EN={EN} showAll />
      </div>
      <div className="mt-5">
        <InfoList title={EN ? "How does it work?" : "¿Cómo funciona?"} items={EN ? [
          "Copy any ID and add it as a friend from Fortnite or the Epic Games app. One is enough.",
          "The 48 h start counting when you add the bot.",
          "Buy your pass or gift: if 48 h have already passed, it arrives right away; if not, as soon as they're up.",
        ] : [
          "Copia cualquier ID y agrégalo como amigo desde Fortnite o la app de Epic Games. Basta con uno.",
          "Las 48 h empiezan a contar desde que agregas al bot.",
          "Compra tu pase o regalo: si ya pasaron las 48 h te llega de inmediato; si no, apenas se cumplan.",
        ]} />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/games/fortnite?tab=tienda"
          className="px-5 py-3 rounded-xl text-sm font-bold text-[var(--on-primary)] hover:brightness-110"
          style={{ background:"var(--primary)" }}>
          {EN ? "Go to the Item Shop" : "Ir a la Tienda"}
        </Link>
        <Link href="/games/fortnite/pases"
          className="px-5 py-3 rounded-xl text-sm font-bold hover:brightness-110"
          style={{ background:"var(--bg)", border:"1px solid var(--border)", color:"var(--text)" }}>
          {EN ? "See passes" : "Ver pases"}
        </Link>
      </div>
    </div>
  );
}

// ─── INNER ────────────────────────────────────────────────
function FortnitePageInner({ TABS }: { TABS: { id: string; label: string }[] }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const t = useT();
  const searchParams = useSearchParams();
  // La pestaña activa sale de la URL (?tab=): enlaces directos y botón "atrás" funcionan.
  const activeTab = searchParams.get("tab") ?? "tienda";
  const shownTab = TABS.some(tb => tb.id === activeTab) ? activeTab : (TABS[0]?.id ?? activeTab);
  const router = useRouter();
  // Si Tienda y Bots están ocultas desde el panel, la primera pestaña visible es una página propia.
  const ownPage = FORTNITE_OWN_PAGES.includes(shownTab);
  useEffect(() => { if (ownPage) router.replace(fortniteTabHref(shownTab)); }, [ownPage, shownTab, router]);

  return (
    <>
      <Navbar />
      <main style={{ background:"var(--bg)", minHeight:"100vh" }}>

        {/* HERO — cabecera compacta: los productos se ven sin bajar */}
        <section className="relative overflow-hidden season-game-hero h-[230px] md:h-[280px]">
          <Image src="/games/fortnite.jpg" alt="Fortnite" fill sizes="100vw" className="object-cover object-[center_30%]" priority/>
          <SeasonSky variant="game" />
          <div className="absolute inset-0"
            style={{ background:"linear-gradient(to right,rgba(0,0,0,0.88) 0%,rgba(0,0,0,0.45) 55%,rgba(0,0,0,0.1) 100%)" }}/>
          <div className="absolute inset-0"
            style={{ background:"linear-gradient(to top,rgba(0,0,0,0.9) 0%,transparent 60%)" }}/>

          {/* Breadcrumb */}
          <div className="absolute top-4 md:top-5 left-0 right-0 z-10">
            <div className="max-w-[1400px] mx-auto px-6 lg:px-8">
              <nav className="flex items-center gap-2 text-xs" style={{ color:"rgba(255,255,255,0.6)" }}>
                <Link href="/" className="hover:text-white transition-colors">{t.checkout.home}</Link>
                <ChevronRight size={11}/>
                <Link href="/games" className="hover:text-white transition-colors">{t.gamePage.games}</Link>
                <ChevronRight size={11}/>
                <span className="text-white">Fortnite</span>
              </nav>
            </div>
          </div>

          {/* Hero text */}
          <div className="absolute inset-0 z-10 flex items-end">
            <div className="max-w-[1400px] mx-auto px-6 lg:px-8 pb-6 md:pb-8 w-full">
              <div className="flex items-center gap-2 mb-2">
                <span className="badge-popular px-3 py-1 rounded-full text-xs font-bold">Battle Royale</span>
                <span className="badge-nuevo px-3 py-1 rounded-full text-xs font-bold">Free to Play</span>
              </div>
              <h1 className="text-5xl md:text-6xl font-bold text-white leading-none tracking-tight mb-3">Fortnite</h1>
              <div className="flex items-center gap-5 flex-wrap">
                <div className="flex items-center gap-1.5">
                  {[1,2,3,4,5].map(i=><Star key={i} size={14} fill="currentColor" className="text-yellow-400"/>)}
                  <span className="text-white text-sm font-semibold ml-1">4.9</span>
                </div>
                <div className="flex items-center gap-1.5" style={{ color:"rgba(255,255,255,0.45)" }}>
                  <Zap size={13} className="text-yellow-400"/><span className="text-xs">{EN ? "Fast delivery" : "Entrega rápida"}</span>
                </div>
                <div className="flex items-center gap-1.5" style={{ color:"rgba(255,255,255,0.45)" }}>
                  <Shield size={13} className="text-green-400"/><span className="text-xs">{EN ? "Secure payment" : "Pago seguro"}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Las mismas pestañas que en pavos, paquetes y pases */}
        {TABS.length > 1 && <FortniteTabs tabs={TABS} active={shownTab} keepScroll />}

        {/* CONTENT — la tienda ocupa todo el ancho con su propio fondo, como la oficial */}
        {shownTab === "bots" ? (
          <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-8">
            <TabBots EN={EN} />
          </div>
        ) : (
          <>
            {/* La web automática (.net) entrega los regalos de la tienda sola, 24/7 */}
            <div className="max-w-[1400px] mx-auto px-4 lg:px-8 pt-6 pb-2">
              <NetPromo path="/store" campaign="fortnite-tienda" />
            </div>
            <FortniteShop />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

export default function FortnitePageClient() {
  const { lang } = usePreferences();
  const vis = useGameVisibility(SLUG);
  // Pavos, paquetes y pases son páginas propias: aquí solo quedan Tienda y Bots.
  const TABS = getTabs(lang, vis.tabVisible);
  return (
    <Suspense fallback={null}>
      <FortnitePageInner TABS={TABS} />
    </Suspense>
  );
}
