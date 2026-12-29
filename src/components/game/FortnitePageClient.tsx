"use client";
// Página principal de Fortnite (/games/fortnite): pestañas + contenido.
//   ?tab=tienda (por defecto) → tienda diaria, a todo el ancho y con su propio aspecto.
//   ?tab=bots                 → IDs de nuestros bots para agregar como amigo.
// Pavos, paquetes y pases tienen su propia página (/games/fortnite/<pestaña>).
import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Clock, Copy, ShoppingBag } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import NetPromo from "@/components/purchase/NetPromo";
import OtherTopUps from "@/components/purchase/OtherTopUps";
import { GameHeader } from "@/components/purchase/PurchasePage";
import { NoticeBox, PurchaseTabs, StepNumber } from "@/components/purchase/PurchaseKit";
import FortniteShop from "@/components/game/fortnite-shop/FortniteShop";
import type { SlimShop } from "@/components/game/fortnite-shop/slim";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import { CopyStatus, FORTNITE, FORTNITE_OWN_PAGES, fortniteTabHref, getTabs } from "@/components/game/FortnitePurchaseParts";
import { ENOUGH_BOTS, FORTNITE_BOTS } from "@/data/fortniteBots";
import { useCopied } from "@/components/purchase/useCopied";

// ─── AGREGAR BOTS ────────────────────────────────────────
function TabBots({ EN, shopHref }: { EN: boolean; shopHref: string | null }) {
  const { copied, failed, copy } = useCopied();
  const steps = EN
    ? ["Copy several of these IDs.", <>In Fortnite or the Epic Games app: <b>Friends → Add friend</b>.</>, <>Wait <b>48 hours</b> and place your order.</>]
    : ["Copia varios de estos ID.", <>En Fortnite o la app de Epic Games: <b>Amigos → Agregar amigo</b>.</>, <>Espera <b>48 horas</b> y haz tu pedido.</>];

  return (
    <>
      <GameHeader EN={EN} game={FORTNITE} section={EN ? "Add bots" : "Agregar bots"} rating={false}
        title={EN ? "Add our bots" : "Agrega a nuestros bots"}
        facts={[
          { icon: "gift", text: EN ? "To receive gifts" : "Para recibir regalos" },
          { icon: "user", text: EN ? `Best with ${ENOUGH_BOTS} or more` : `Mejor ${ENOUGH_BOTS} o más` },
          { icon: "safe", text: EN ? "No password" : "Sin contraseña" },
        ]} />
      <div className="mx-auto max-w-[1200px] space-y-4 px-3 py-4 sm:px-4 lg:space-y-6 lg:px-8 lg:py-8">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr] lg:gap-6">
          <section className="panel p-4 sm:p-6">
            <h2 className="mb-4 text-[17px] font-bold text-ink">{EN ? "How to add them" : "Cómo agregarlos"}</h2>
            <ol className="space-y-3">
              {steps.map((s, i) => (
                <li key={i} className="flex items-center gap-3 text-[15px] leading-snug text-ink"><StepNumber n={i + 1} /><span>{s}</span></li>
              ))}
            </ol>
          </section>
          <NoticeBox tone="info" icon={<Clock size={19} />} title={EN ? "Why add several?" : "¿Por qué agregar varios?"}>
            {EN
              ? <>To send you gifts in Fortnite we must be friends for at least <b>48 hours</b> before your order. Each bot sends just <b>5 gifts every 24 hours</b>: if you have several and one runs out, another sends yours.</>
              : <>Para enviarte regalos en Fortnite debemos ser amigos por al menos <b>48 horas</b> antes de tu pedido. Cada bot envía solo <b>5 regalos cada 24 horas</b>: si tienes varios y uno se queda sin envíos, otro te manda el tuyo.</>}
          </NoticeBox>
        </div>

        <section className="panel p-4 sm:p-6">
          <h2 className="mb-1 text-[17px] font-bold text-ink">{EN ? "Our Epic IDs" : "Nuestros Epic ID"}</h2>
          <p className="mb-4 text-sm text-muted">{EN ? "Tap one to copy it. The newest go first." : "Toca uno para copiarlo. Los más nuevos van primero."}</p>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {FORTNITE_BOTS.map((id) => {
              const ok = copied === id;
              return (
                <li key={id}>
                  <button type="button" onClick={() => copy(id)} aria-label={EN ? `Copy ${id}` : `Copiar ${id}`}
                    className={`flex h-16 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors ${ok ? "bg-ok-soft ring-2 ring-ok" : "bg-card ring-1 ring-line hover:bg-card-hover hover:ring-primary"}`}>
                    <span aria-hidden className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-sunken text-[13px] font-bold tabular-nums text-muted">{Number(id.slice(-4))}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-ink">{id}</span>
                    <span aria-hidden className={`flex flex-shrink-0 items-center gap-1.5 text-[13px] font-bold ${ok ? "text-ok" : "text-primary"}`}>
                      {ok ? <Check size={16} strokeWidth={3} /> : <Copy size={15} />}
                      {ok ? (EN ? "Copied!" : "¡Copiado!") : (EN ? "Copy" : "Copiar")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <CopyStatus copied={copied} failed={failed} EN={EN} />
        </section>

        {shopHref && (
          <Link href={shopHref} className="btn btn-secondary btn-lg w-full sm:w-auto">
            <ShoppingBag size={18} aria-hidden /> {EN ? "See today's shop" : "Ver la tienda de hoy"}
          </Link>
        )}
      </div>
    </>
  );
}

/** `initial`: la tienda de hoy ya leída en el servidor (null si no llegó a tiempo: la pide el navegador). */
export default function FortnitePageClient({ initial }: { initial: SlimShop | null }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const vis = useGameVisibility(FORTNITE.slug);
  // Pavos, paquetes y pases son páginas propias: aquí solo quedan Tienda y Bots.
  const TABS = getTabs(lang, vis.tabVisible, true);
  // La pestaña activa sale de la URL (?tab=): enlaces directos y botón "atrás" funcionan.
  const activeTab = useSearchParams().get("tab") ?? "tienda";
  const shownTab = TABS.some((tb) => tb.id === activeTab) ? activeTab : (TABS[0]?.id ?? activeTab);
  const router = useRouter();
  // Si Tienda y Bots están ocultas desde el panel, la primera pestaña visible es una página propia.
  const ownPage = FORTNITE_OWN_PAGES.includes(shownTab);
  useEffect(() => { if (ownPage) router.replace(fortniteTabHref(shownTab)); }, [ownPage, shownTab, router]);

  return (
    <>
      <Navbar />
      <main style={{ background:"var(--bg)", minHeight:"100vh" }}>
        {TABS.length > 1 && <PurchaseTabs tabs={TABS} active={shownTab} />}
        {shownTab === "bots" ? (
          <TabBots EN={EN} shopHref={vis.tabVisible("tienda") ? fortniteTabHref("tienda") : null} />
        ) : (
          <FortniteShop
            initial={initial}
            rating={<ReviewBadge game="fortnite" EN={EN} />}
            // La web automática (.net) entrega los regalos de la tienda sola, 24/7
            promo={<NetPromo path="/store" campaign="fortnite-tienda" />}
          />
        )}
        {/* Con su propio fondo y por delante del de la tienda, que sigue pegado a la pantalla hasta el pie. */}
        <div className="relative" style={{ background:"var(--bg)" }}>
          <div className={`mx-auto max-w-[1200px] px-3 pb-8 sm:px-4 lg:px-8 ${shownTab === "bots" ? "" : "pt-8"}`}><OtherTopUps game="fortnite" /></div>
        </div>
      </main>
      <Footer />
    </>
  );
}
