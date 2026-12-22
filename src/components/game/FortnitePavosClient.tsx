"use client";
// Recarga de pavos: todas las cantidades en una sola página (plantilla de compra).
//   /games/fortnite/pavos           → nada elegido (a esta lleva la pestaña "Recarga de Pavos").
//   /games/fortnite/<slug-de-pavos> → esa cantidad ya elegida.
// Al elegir, la dirección cambia a la de esa cantidad sin recargar.
// Aquí solo se pregunta con qué inicia sesión: el acceso a la cuenta se pide DESPUÉS de pagar.
// Con el interruptor "comprobante" del panel encendido, se envía con el botón seguro del chat del
// pedido (cifrado, se borra al terminar); apagado, se coordina por WhatsApp como antes.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { PAVOS } from "@/data/fortnite";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEY, flowOn, uaSlug } from "@/lib/paymentProof";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import {
  getTabs, AccessNotice, FortniteCrumbs, FortniteHeader, FortniteTabs, PlatformChips,
  RegionPicker, regionName, regionPrice, type FnRegion,
} from "@/components/game/FortnitePurchaseParts";
import NetPromo from "@/components/purchase/NetPromo";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import { HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step } from "@/components/purchase/PurchaseKit";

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
  const viaChat = flowOn(overrides, PROOF_FLOW_KEY); // acceso por el chat del pedido (no WhatsApp)
  const TABS = getTabs(lang, vis.tabVisible);
  const allOptions = vis.filterProducts(PAVOS);
  // Región de la cuenta: Global (cualquier cuenta) o Ucrania (solo cuentas con esa región, más barato).
  const [region, setRegion] = useState<FnRegion>("global");
  const hasUA = allOptions.some((o) => o.priceUA != null);
  const options = region === "ua" ? allOptions.filter((o) => o.priceUA != null) : allOptions;
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;
  const price = p ? regionPrice(p, region) : null;
  const cartSlug = p ? (region === "ua" ? uaSlug(p.slug) : p.slug) : null;
  const hidden = allOptions.length === 0 || !vis.tabVisible("pavos");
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

  function pickRegion(next: FnRegion) {
    if (next === region) return;
    setRegion(next);
    setAdded(false);
    setNotice(null);
    // Ese producto no se vende en la otra región: se quita la elección.
    const cur = allOptions.find((o) => o.slug === selected);
    if (cur && regionPrice(cur, next) == null) {
      setSelected(null);
      window.history.replaceState(null, "", `/games/${SLUG}/pavos`);
    }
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

  function addToCart(bump = true) {
    if (!p || price == null || !cartSlug) return;
    addItem({
      slug: cartSlug, name: region === "ua" ? `${title} · ${EN ? "Ukraine region" : "Región Ucrania"}` : title, img: p.img,
      price, priceOld: p.priceOld,
      region: region === "ua" ? "Ucrania" : p.region, format: p.format, tabLabel: p.tabLabel,
      orderData: { platform: platform ?? undefined },
    }, { bump });
  }

  function onBuy() {
    if (!validate() || !p) return;
    addToCart(false); // ya en el carrito: actualiza sus datos sin sumar otra unidad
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

        <FortniteTabs tabs={TABS} active="pavos" />

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <FortniteCrumbs EN={EN} label={EN ? "V-Bucks" : "Pavos"} />
          <FortniteHeader rating={<ReviewBadge game="fortnite" EN={EN} href="#resenas" />}
            title={EN ? "Fortnite V-Bucks top-up" : "Recarga de pavos de Fortnite"}
            line={EN ? "Straight to your account · Delivery in 5–10 minutes · All platforms except Nintendo"
                     : "Directo a tu cuenta · Entrega en 5–10 minutos · Todas las plataformas excepto Nintendo"} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step ref={amountRef} n={1} title={EN ? "Choose the amount" : "Elige la cantidad"}>
                  {hasUA && <RegionPicker EN={EN} value={region} onChange={pickRegion} />}
                  <OptionGrid
                    label={EN ? "V-Bucks amount" : "Cantidad de pavos"}
                    selected={p?.slug ?? null}
                    onSelect={choose}
                    options={options.map((o) => ({
                      id: o.slug, img: o.img, price: regionPrice(o, region) ?? o.price, priceOld: o.priceOld,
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
                  <PlatformChips EN={EN} value={platform} error={errors.platform}
                    onChange={(id) => { setPlatform(id); setErrors((prev) => ({ ...prev, platform: false })); setNotice(null); }} />
                  <AccessNotice viaChat={viaChat} EN={EN} />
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
                <CustomerReviews EN={EN} game="fortnite" gameName="Fortnite" />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText}
                rows={[
                  { label: EN ? "Region" : "Región", value: regionName(region, EN) },
                  { label: EN ? "Delivery" : "Entrega", value: EN ? "5–10 minutes" : "5–10 minutos" },
                ]}
                price={price} priceOld={p?.priceOld ?? null}
                inCart={!!cartSlug && isInCart(cartSlug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
                accessSlugs={cartSlug ? [cartSlug] : options.map((o) => o.slug)}
              />
              {region !== "ua" && <NetPromo variant="card" path="/pavos" campaign="fortnite-pavos-ficha" />}
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={price} onBuy={onBuy} />
      <Footer />
    </>
  );
}
