"use client";
// Recarga de pavos: todas las cantidades en una sola página (plantilla de compra).
// /games/fortnite/<slug-de-pavos> abre esta página con esa cantidad elegida; al cambiarla,
// la dirección se actualiza sin recargar.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, MessageCircle } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { PAVOS } from "@/data/fortnite";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import { ALL_PLATFORMS, PlatformIcon, getTabs } from "@/components/game/FortniteProductClient";
import NetPromo from "@/components/purchase/NetPromo";
import {
  ChoiceChips, HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step, TextField,
} from "@/components/purchase/PurchaseKit";

const SLUG = "fortnite";

export default function FortnitePavosClient({ slug }: { slug: string }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const TABS = getTabs(lang, vis.tabVisible);
  const options = vis.filterProducts(PAVOS);
  const [selected, setSelected] = useState(slug);
  const p = options.find((o) => o.slug === selected) ?? options[0];
  const hidden = !p || !vis.tabVisible("pavos");
  useEffect(() => { if (hidden) router.replace(`/games/${SLUG}`); }, [hidden, router]);

  // ── Datos del cliente ──────────────────────────────────────────
  const [platform, setPlatform] = useState<string | null>(null);
  const [account, setAccount] = useState("");
  const [gameName, setGameName] = useState("");
  const [viaWhatsapp, setViaWhatsapp] = useState(false);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const detailsRef = useRef<HTMLElement>(null);

  const title = p ? ((EN ? p.amountEN || p.amount : p.amount) ?? "") : "";
  useEffect(() => { if (p) document.title = `${p.amount} — Fortnite — KidStore`; }, [p]);
  if (!p) return null;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    window.history.replaceState(null, "", `/games/${SLUG}/${next}`);
  }

  function validate(): boolean {
    if (viaWhatsapp) { setErrors({}); setNotice(null); return true; }
    const e: Record<string, boolean> = {};
    if (!platform) e.platform = true;
    if (!account.trim()) e.account = true;
    if (!gameName.trim()) e.gameName = true;
    setErrors(e);
    const ok = Object.keys(e).length === 0;
    setNotice(ok ? null : (EN ? "Complete the details in step 2 to continue." : "Completa los datos del paso 2 para continuar."));
    if (!ok) detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    return ok;
  }

  function addToCart() {
    addItem({
      slug: p.slug, name: title, img: p.img,
      price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel,
      orderData: viaWhatsapp ? {} : {
        user: account.trim() || undefined,
        gameName: gameName.trim() || undefined,
        platform: platform ?? undefined,
      },
    });
  }

  function onBuy() {
    if (!validate()) return;
    if (!isInCart(p.slug)) addToCart();
    router.push("/checkout");
  }

  function onAdd() {
    if (!validate()) return;
    addToCart();
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  function onWish() {
    toggleWish({
      slug: p.slug, name: title, img: p.img, price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: "Fortnite", gameSlug: SLUG,
    });
  }

  const clear = (k: string) => { setErrors((prev) => ({ ...prev, [k]: false })); setNotice(null); };
  const required = EN ? "Required" : "Este dato es obligatorio";

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>

        {/* Pestañas de Fortnite */}
        <div className="sticky top-[66px] md:top-[107px] z-30 w-full"
          style={{ background:"var(--navbar-bg)", backdropFilter:"blur(16px)", WebkitBackdropFilter:"blur(16px)", borderBottom:"1px solid var(--border)" }}>
          <div className="max-w-[1200px] mx-auto px-4 lg:px-8 flex justify-center overflow-x-auto" style={{ scrollbarWidth:"none" }}>
            {TABS.map((tab) => (
              <Link key={tab.id} href={`/games/${SLUG}?tab=${tab.id}`}
                className="flex-shrink-0 px-5 py-4 text-sm font-semibold relative whitespace-nowrap"
                style={{ color: tab.id === "pavos" ? "var(--primary)" : "var(--text-muted)" }}>
                {tab.label}
                {tab.id === "pavos" && <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full" style={{ background:"var(--primary)" }} />}
              </Link>
            ))}
          </div>
        </div>

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <nav aria-label="breadcrumb" className="flex items-center gap-1.5 text-xs mb-4 flex-wrap" style={{ color:"var(--text-subtle)" }}>
            <Link href="/" className="hover:underline">{EN ? "Home" : "Inicio"}</Link><ChevronRight size={12} />
            <Link href={`/games/${SLUG}`} className="hover:underline">Fortnite</Link><ChevronRight size={12} />
            <span style={{ color:"var(--text-muted)" }}>{EN ? "V-Bucks" : "Pavos"}</span>
          </nav>

          <header className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold" style={{ color:"var(--text)" }}>
              {EN ? "Fortnite V-Bucks top-up" : "Recarga de pavos de Fortnite"}
            </h1>
            <p className="text-sm mt-1" style={{ color:"var(--text-muted)" }}>
              {EN ? "Straight to your account · Delivery in 5–10 minutes · All platforms except Nintendo"
                  : "Directo a tu cuenta · Entrega en 5–10 minutos · Todas las plataformas excepto Nintendo"}
            </p>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step n={1} title={EN ? "Choose the amount" : "Elige la cantidad"}>
                  <OptionGrid
                    label={EN ? "V-Bucks amount" : "Cantidad de pavos"}
                    selected={p.slug}
                    onSelect={choose}
                    options={options.map((o) => ({
                      id: o.slug, img: o.img, price: o.price, priceOld: o.priceOld,
                      title: (EN ? o.amountEN || o.amount : o.amount) ?? "",
                      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
                    }))}
                  />
                </Step>
              </div>

              <div className="order-2">
                <Step ref={detailsRef} n={2} title={EN ? "Your account details" : "Datos de tu cuenta"}
                  hint={EN ? "So we know where to deliver your V-Bucks." : "Para saber a qué cuenta enviar tus pavos."}>
                  {!viaWhatsapp ? (
                    <div className="space-y-5">
                      <ChoiceChips
                        label={EN ? "How do you sign in to Fortnite?" : "¿Con qué inicias sesión en Fortnite?"}
                        value={platform}
                        onChange={(id) => { setPlatform(id); clear("platform"); }}
                        error={errors.platform ? (EN ? "Choose one option" : "Elige una opción") : undefined}
                        options={ALL_PLATFORMS.map((pl) => ({ id: pl.id, label: pl.label, icon: <PlatformIcon id={pl.id} size={18} /> }))}
                      />
                      <TextField id="account" autoComplete="username"
                        label={EN ? "Email or username of that account" : "Correo o usuario de esa cuenta"}
                        placeholder={EN ? "e.g. name@email.com" : "ej. nombre@correo.com"}
                        value={account} onChange={(v) => { setAccount(v); clear("account"); }}
                        error={errors.account ? required : undefined}
                        hint={EN ? "Never type your password here. We'll coordinate access privately on WhatsApp."
                                 : "Nunca escribas tu contraseña aquí. El acceso lo coordinamos en privado por WhatsApp."} />
                      <TextField id="gameName"
                        label={EN ? "Your name in Fortnite" : "Tu nombre en Fortnite"}
                        placeholder={EN ? "e.g. KidStorePlayer" : "ej. KidStoreGamer"}
                        value={gameName} onChange={(v) => { setGameName(v); clear("gameName"); }}
                        error={errors.gameName ? required : undefined} />
                    </div>
                  ) : (
                    <p className="text-sm rounded-xl p-4 leading-relaxed"
                      style={{ background:"rgba(37,211,102,0.08)", color:"var(--text)" }}>
                      {EN ? "Perfect. After paying we'll write to you on WhatsApp and ask for your account details there."
                          : "Perfecto. Después de pagar te escribimos por WhatsApp y ahí te pedimos los datos de tu cuenta."}
                    </p>
                  )}

                  <label className="mt-5 flex items-center gap-3 p-3 rounded-xl cursor-pointer select-none"
                    style={{ background:"var(--surface)" }}>
                    <input type="checkbox" checked={viaWhatsapp}
                      onChange={(e) => { setViaWhatsapp(e.target.checked); setErrors({}); setNotice(null); }}
                      className="w-5 h-5 flex-shrink-0 accent-[var(--primary)]" />
                    <MessageCircle size={18} className="flex-shrink-0" style={{ color:"#25D366" }} />
                    <span className="text-sm" style={{ color:"var(--text)" }}>
                      {EN ? "I'd rather send my details on WhatsApp" : "Prefiero enviar mis datos por WhatsApp"}
                    </span>
                  </label>
                </Step>
              </div>

              <div className="order-4">
                <HowItWorks
                  steps={EN ? [
                    { title:"Choose and pay", text:"Pick the amount, fill in your details and pay with Yape, Plin, bank transfer, PayPal or Binance Pay." },
                    { title:"We message you", text:"We contact you on WhatsApp to access your account safely. We never ask for your password on the website." },
                    { title:"Get your V-Bucks", text:"They arrive in your account in 5–10 minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:"Elige la cantidad, completa tus datos y paga con Yape, Plin, transferencia, PayPal o Binance Pay." },
                    { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura. Nunca pedimos tu contraseña en la web." },
                    { title:"Recibes tus pavos", text:"Llegan a tu cuenta en 5–10 minutos." },
                  ]}
                  faqs={EN ? [
                    { q:"Why do you need access to my account?", a:"The top-up is made directly in your account. After payment we coordinate access on WhatsApp; your data is only used to complete the purchase." },
                    { q:"Which platforms are supported?", a:"V-Bucks work on all platforms except Nintendo." },
                    { q:"Is there any requirement?", a:"Xbox account linked to Epic Games, no parental controls (18+)." },
                  ] : [
                    { q:"¿Por qué necesitan entrar a mi cuenta?", a:"La recarga se hace directamente en tu cuenta. Después del pago coordinamos el acceso por WhatsApp; tus datos solo se usan para completar la compra." },
                    { q:"¿En qué plataformas sirven?", a:"Los pavos sirven en todas las plataformas excepto Nintendo." },
                    { q:"¿Hay algún requisito?", a:"Cuenta Xbox vinculada a Epic Games, sin controles parentales (18+)." },
                  ]}
                />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p.img} title={title}
                rows={[
                  { label: EN ? "Region" : "Región", value: p.region },
                  { label: EN ? "Delivery" : "Entrega", value: EN ? "5–10 minutes" : "5–10 minutos" },
                ]}
                price={p.price} priceOld={p.priceOld}
                inCart={isInCart(p.slug)} added={added} wished={isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
              />
              <NetPromo variant="card" campaign="fortnite-pavos-ficha" />
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={title} price={p.price} onBuy={onBuy} />
      <Footer />
    </>
  );
}
