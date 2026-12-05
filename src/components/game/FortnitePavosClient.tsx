"use client";
// Recarga de pavos: todas las cantidades en una sola página (plantilla de compra).
//   /games/fortnite/pavos           → nada elegido (a esta lleva la pestaña "Recarga de Pavos").
//   /games/fortnite/<slug-de-pavos> → esa cantidad ya elegida.
// Al elegir, la dirección cambia a la de esa cantidad sin recargar.
// Aquí solo se pregunta con qué inicia sesión: el acceso a la cuenta se pide DESPUÉS de pagar.
// Con el interruptor "comprobante" del panel encendido, se envía con el botón seguro del chat del
// pedido (cifrado, se borra al terminar); apagado, se coordina por WhatsApp como antes.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Lock, MessageCircle } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { PAVOS } from "@/data/fortnite";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEY } from "@/lib/paymentProof";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import { ALL_PLATFORMS, PlatformIcon, fortniteTabHref, getTabs } from "@/components/game/FortniteProductClient";
import NetPromo from "@/components/purchase/NetPromo";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import {
  ChoiceChips, HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step,
} from "@/components/purchase/PurchaseKit";

const SLUG = "fortnite";

export default function FortnitePavosClient({ slug }: { slug: string | null }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const { overrides } = useVisibility();
  const viaChat = overrides[PROOF_FLOW_KEY] === true; // acceso por el chat del pedido (no WhatsApp)
  const TABS = getTabs(lang, vis.tabVisible);
  const options = vis.filterProducts(PAVOS);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;
  const hidden = options.length === 0 || !vis.tabVisible("pavos");
  useEffect(() => { if (hidden) router.replace(`/games/${SLUG}`); }, [hidden, router]);

  // Quien llega desde el enlace viejo (?tab=pavos) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [platform, setPlatform] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const amountRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);

  const title = p ? ((EN ? p.amountEN || p.amount : p.amount) ?? "") : "";
  useEffect(() => {
    document.title = p ? `${p.amount} — Fortnite — KidStore` : (EN ? "V-Bucks top-up — Fortnite — KidStore" : "Recarga de pavos — Fortnite — KidStore");
  }, [p, EN]);
  if (hidden) return null;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors((prev) => ({ ...prev, amount: false }));
    setNotice(null);
    window.history.replaceState(null, "", `/games/${SLUG}/${next}`);
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.amount = true;
    if (!platform) e.platform = true;
    setErrors(e);
    if (e.amount) {
      setNotice(EN ? "Choose an amount in step 1." : "Elige una cantidad en el paso 1.");
      amountRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.platform) {
      setNotice(EN ? "Tell us how you sign in to Fortnite (step 2)." : "Dinos con qué inicias sesión en Fortnite (paso 2).");
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    setNotice(null);
    return true;
  }

  function addToCart() {
    if (!p) return;
    addItem({
      slug: p.slug, name: title, img: p.img,
      price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel,
      orderData: { platform: platform ?? undefined },
    });
  }

  function onBuy() {
    if (!validate() || !p) return;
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
    if (!p) return;
    toggleWish({
      slug: p.slug, name: title, img: p.img, price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: "Fortnite", gameSlug: SLUG,
    });
  }

  const chooseText = EN ? "Choose an amount" : "Elige una cantidad";

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>

        {/* Pestañas de Fortnite */}
        <div className="sticky top-[66px] md:top-[107px] z-30 w-full"
          style={{ background:"var(--navbar-bg)", backdropFilter:"blur(16px)", WebkitBackdropFilter:"blur(16px)", borderBottom:"1px solid var(--border)" }}>
          <div className="max-w-[1200px] mx-auto px-4 lg:px-8 flex justify-center overflow-x-auto" style={{ scrollbarWidth:"none" }}>
            {TABS.map((tab) => (
              <Link key={tab.id} href={fortniteTabHref(tab.id)}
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
                <Step ref={amountRef} n={1} title={EN ? "Choose the amount" : "Elige la cantidad"}>
                  <OptionGrid
                    label={EN ? "V-Bucks amount" : "Cantidad de pavos"}
                    selected={p?.slug ?? null}
                    onSelect={choose}
                    options={options.map((o) => ({
                      id: o.slug, img: o.img, price: o.price, priceOld: o.priceOld,
                      title: (EN ? o.amountEN || o.amount : o.amount) ?? "",
                      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
                    }))}
                  />
                  {errors.amount && (
                    <p className="text-xs mt-2" style={{ color:"#DC2626" }}>{chooseText}</p>
                  )}
                </Step>
              </div>

              <div className="order-2">
                <Step ref={detailsRef} n={2} title={EN ? "Your account" : "Tu cuenta"}>
                  <ChoiceChips
                    label={EN ? "How do you sign in to Fortnite?" : "¿Con qué inicias sesión en Fortnite?"}
                    value={platform}
                    onChange={(id) => { setPlatform(id); setErrors((prev) => ({ ...prev, platform: false })); setNotice(null); }}
                    error={errors.platform ? (EN ? "Choose one option" : "Elige una opción") : undefined}
                    options={ALL_PLATFORMS.map((pl) => ({ id: pl.id, label: pl.label, icon: <PlatformIcon id={pl.id} size={18} /> }))}
                  />

                  {viaChat ? (
                    <div className="mt-5 flex items-start gap-3 rounded-xl p-4"
                      style={{ background:"rgba(5,150,105,0.08)", border:"1px solid rgba(5,150,105,0.4)" }}>
                      <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background:"#059669", color:"#fff" }}><Lock size={17} /></span>
                      <div className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
                        <p className="font-bold">{EN ? "Your account access, sent securely" : "El acceso a tu cuenta, de forma segura"}</p>
                        <p className="mt-0.5" style={{ color:"var(--text-muted)" }}>
                          {EN
                            ? "Don't type it here. After paying and uploading your payment screenshot, your order chat opens: send us the access there with the secure button (it's encrypted and deleted when we finish). If you get a verification code, send it in the same chat."
                            : "No lo escribas aquí. Después de pagar y subir la captura del pago se abre el chat de tu pedido: ahí nos envías el acceso con el botón seguro (va cifrado y se borra al terminar). Si te llega un código de verificación, lo mandas por el mismo chat."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5 flex items-start gap-3 rounded-xl p-4"
                      style={{ background:"rgba(37,211,102,0.10)", border:"1px solid rgba(37,211,102,0.45)" }}>
                      <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background:"#25D366", color:"#fff" }}><MessageCircle size={18} /></span>
                      <div className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
                        <p className="font-bold">{EN ? "Your details are sent on WhatsApp" : "Tus datos se envían por WhatsApp"}</p>
                        <p className="mt-0.5" style={{ color:"var(--text-muted)" }}>
                          {EN
                            ? "After paying, we'll ask for your account access on WhatsApp. Many accounts have two-step verification, so we'll ask you for the code you receive. Never type your password on the website."
                            : "Después de pagar te pedimos el acceso a tu cuenta por WhatsApp. Muchas cuentas tienen verificación en dos pasos, así que te pediremos el código que te llegue. Nunca escribas tu contraseña en la web."}
                        </p>
                      </div>
                    </div>
                  )}
                </Step>
              </div>

              <div className="order-4">
                <HowItWorks
                  steps={EN ? [
                    { title:"Choose and pay", text:`Pick the amount, tell us how you sign in and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    viaChat
                      ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
                      : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
                    { title:"Get your V-Bucks", text:"They arrive in your account in 5–10 minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige la cantidad, dinos con qué inicias sesión y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    viaChat
                      ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
                      : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
                    { title:"Recibes tus pavos", text:"Llegan a tu cuenta en 5–10 minutos." },
                  ]}
                  faqs={EN ? [
                    { q:"Is there any requirement?", a:"No. We only need access to your Epic Games account, or to the account you use to sign in to Fortnite (PlayStation, Xbox, Google…)." },
                    { q:"Why will you ask me for a code?", a:`Many accounts have two-step verification: when we sign in, a code is sent to your email or phone. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} and we finish the top-up.` },
                    { q:"Which platforms are supported?", a:"V-Bucks work on all platforms except Nintendo." },
                  ] : [
                    { q:"¿Hay algún requisito?", a:"No. Solo necesitamos acceso a tu cuenta de Epic Games o a la cuenta con la que inicias sesión en Fortnite (PlayStation, Xbox, Google…)." },
                    { q:"¿Por qué me pedirán un código?", a:`Muchas cuentas tienen verificación en dos pasos: al entrar, te llega un código a tu correo o celular. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} y terminamos la recarga.` },
                    { q:"¿En qué plataformas sirven?", a:"Los pavos sirven en todas las plataformas excepto Nintendo." },
                  ]}
                />
              </div>

              <div className="order-5 empty:hidden">
                <CustomerReviews EN={EN} />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText}
                rows={[
                  { label: EN ? "Region" : "Región", value: "Global" },
                  { label: EN ? "Delivery" : "Entrega", value: EN ? "5–10 minutes" : "5–10 minutos" },
                ]}
                price={p?.price ?? null} priceOld={p?.priceOld ?? null}
                inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
              />
              <NetPromo variant="card" campaign="fortnite-pavos-ficha" />
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={p?.price ?? null} onBuy={onBuy} />
      <Footer />
    </>
  );
}
