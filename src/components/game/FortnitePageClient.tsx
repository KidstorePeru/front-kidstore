"use client";
// Página principal de Fortnite (/games/fortnite): cabecera del juego + pestañas.
//   ?tab=tienda (por defecto) → tienda diaria.
//   ?tab=bots                 → IDs de nuestros bots para agregar como amigo.
// Pavos, paquetes y pases tienen su propia página (/games/fortnite/<pestaña>).
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronRight, Clock, Copy, Shield, Star, Zap } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import NetPromo from "@/components/purchase/NetPromo";
import FortniteShop from "@/components/game/fortnite-shop/FortniteShop";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useT } from "@/i18n";
import { SeasonSky } from "@/seasons/decor";
import { FORTNITE_OWN_PAGES, FortniteTabs, fortniteTabHref, getTabs } from "@/components/game/FortnitePurchaseParts";
import { FORTNITE_BOTS } from "@/data/fortniteBots";

const SLUG = "fortnite";

// ─── AGREGAR BOTS (diseño de tarjetas elegido por el usuario) ───
const BOT_GRADIENTS = [
  ["#7C3AED","#4F46E5"], ["#0EA5E9","#6366F1"], ["#EC4899","#8B5CF6"],
  ["#14B8A6","#0EA5E9"], ["#F59E0B","#EF4444"], ["#10B981","#0EA5E9"],
  ["#8B5CF6","#EC4899"], ["#EF4444","#F97316"], ["#6366F1","#14B8A6"],
  ["#F97316","#EAB308"], ["#06B6D4","#8B5CF6"], ["#84CC16","#10B981"],
  ["#A855F7","#EC4899"], ["#3B82F6","#06B6D4"], ["#22C55E","#84CC16"],
  ["#D946EF","#7C3AED"], ["#F43F5E","#EC4899"], ["#0891B2","#3B82F6"],
  ["#65A30D","#22C55E"], ["#EA580C","#F59E0B"],
];

function TabBots() {
  const { lang } = usePreferences();
  const [copied, setCopied] = useState<string|null>(null);
  const handleCopy = (id:string) => {
    navigator.clipboard.writeText(id);
    setCopied(id);
    setTimeout(()=>setCopied(null), 2000);
  };
  return (
    <div className="max-w-3xl mx-auto">
      <div className="rounded-2xl p-5 mb-8 flex gap-4"
        style={{background:"rgba(59,130,246,0.07)",border:"1px solid rgba(59,130,246,0.18)"}}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{background:"rgba(59,130,246,0.15)",border:"1px solid rgba(59,130,246,0.25)"}}>
          <Clock size={18} className="text-blue-400"/>
        </div>
        <div>
          <p className="text-sm font-bold mb-1" style={{color:"var(--text)"}}>{lang === "EN" ? "Why add a bot?" : "¿Por qué agregar un bot?"}</p>
          <p className="text-xs leading-relaxed" style={{color:"var(--text-muted)"}}>
            {lang === "EN"
              ? <>To send you gifts in Fortnite we must be friends for at least{" "}<span className="font-bold" style={{color:"var(--text)"}}>48 hours</span> before your order. Add any of these IDs from the Epic Games app and then place your order.</>
              : <>Para enviarte regalos en Fortnite debemos ser amigos por al menos{" "}<span className="font-bold" style={{color:"var(--text)"}}>48 horas</span> antes de tu pedido. Agrega cualquiera de estos IDs desde la app de Epic Games y luego realiza tu compra.</>
            }
          </p>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {FORTNITE_BOTS.map((id, index) => {
          const [from, to] = BOT_GRADIENTS[index % BOT_GRADIENTS.length];
          return (
            <div key={id} className="rounded-2xl overflow-hidden transition-all hover:-translate-y-0.5"
              style={{background:"var(--card)",border:"1px solid var(--border)"}}>
              <div className="relative flex items-center justify-center py-5"
                style={{background:`linear-gradient(135deg,${from}22,${to}12)`,borderBottom:"1px solid var(--border)"}}>
                <div className="relative w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center"
                  style={{background:`linear-gradient(135deg,${from},${to})`,boxShadow:`0 4px 20px ${from}50`}}>
                  <div className="absolute inset-0 opacity-20"
                    style={{backgroundImage:"radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4) 0%, transparent 60%)"}}/>
                  <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                    <circle cx="20" cy="13" r="7" fill="rgba(255,255,255,0.9)"/>
                    <path d="M8 39 C8 29 13 25 20 25 C27 25 32 29 32 39" fill="rgba(255,255,255,0.85)"/>
                    <path d="M13 11 Q20 5 27 11" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" fill="none" strokeLinecap="round"/>
                  </svg>
                  <div className="absolute bottom-0.5 right-0.5 w-5 h-5 rounded-lg flex items-center justify-center text-[9px] font-black text-white"
                    style={{background:"rgba(0,0,0,0.4)",backdropFilter:"blur(4px)"}}>
                    {index+1}
                  </div>
                </div>
                <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold"
                  style={{background:"rgba(16,185,129,0.15)",border:"1px solid rgba(16,185,129,0.3)",color:"#6EE7B7"}}>
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400"/> Online
                </div>
              </div>
              <div className="p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-1" style={{color:"var(--text-subtle)"}}>Epic ID</p>
                <p className="text-sm font-bold mb-3 break-all leading-snug" style={{color:"var(--text)"}}>{id}</p>
                <button onClick={()=>handleCopy(id)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all"
                  style={{
                    background: copied===id ? "rgba(16,185,129,0.12)" : `linear-gradient(135deg,${from}20,${to}15)`,
                    border:     copied===id ? "1px solid rgba(16,185,129,0.35)" : `1px solid ${from}40`,
                    color:      copied===id ? "#6EE7B7" : "var(--text-muted)",
                  }}>
                  {copied===id ? <Check size={13}/> : <Copy size={13}/>}
                  {copied===id ? (lang === "EN" ? "Copied!" : "¡Copiado!") : (lang === "EN" ? "Copy ID" : "Copiar ID")}
                </button>
              </div>
            </div>
          );
        })}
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
            <TabBots />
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
