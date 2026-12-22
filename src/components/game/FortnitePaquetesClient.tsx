"use client";
// Paquetes de Fortnite: todos en una sola página (misma plantilla que la recarga de pavos).
//   /games/fortnite/paquetes          → nada elegido (a esta lleva la pestaña "Paquetes").
//   /games/fortnite/<slug-del-paquete> → ese paquete ya elegido.
// Al elegir, la dirección cambia a la de ese paquete sin recargar. Solo se pregunta con qué
// inicia sesión: el acceso a la cuenta se pide DESPUÉS de pagar (chat seguro o WhatsApp, según
// el interruptor "Paquetes" del panel).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { PAQUETES, isOnSale, productAt } from "@/data/fortnite";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS, flowOn, uaSlug } from "@/lib/paymentProof";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import {
  getTabs, AccessNotice, FortniteCrumbs, FortniteHeader, FortniteTabs, PlatformChips,
  RegionPicker, regionName, regionPrice, regionPriceOld, type FnRegion,
} from "@/components/game/FortnitePurchaseParts";
import NetPromo from "@/components/purchase/NetPromo";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import { limaDateTime } from "@/lib/limaDate";
import { HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step } from "@/components/purchase/PurchaseKit";

const SLUG = "fortnite";
const BASE = `/games/${SLUG}/paquetes`;

/** `clock`: hora con la que el servidor generó la página (para que ya salga con las ofertas de ese momento). */
export default function FortnitePaquetesClient({ slug, clock: serverClock }: { slug: string | null; clock: number }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const clock = useFortniteClock(serverClock);
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const { overrides } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.paquetes); // acceso por el chat del pedido (no WhatsApp)
  const TABS = getTabs(lang, vis.tabVisible);
  // Solo los que se venden ahora (los retirados por fecha desaparecen a su hora), con su oferta si está en marcha.
  const allOptions = vis.filterProducts(PAQUETES).filter((o) => isOnSale(o, clock)).map((o) => productAt(o, clock));
  // Región de la cuenta: Global (cualquier cuenta) o Ucrania (solo cuentas con esa región, más barato).
  // En Ucrania solo se muestran los paquetes que tienen precio para esa región.
  const [region, setRegion] = useState<FnRegion>("global");
  const hasUA = allOptions.some((o) => o.priceUA != null);
  const options = region === "ua" ? allOptions.filter((o) => o.priceUA != null) : allOptions;
  const [selected, setSelected] = useState<string | null>(slug);
  const offerEnd = options.find((o) => o.offerEnd != null)?.offerEnd;
  const p = options.find((o) => o.slug === selected) ?? null;
  const price = p ? regionPrice(p, region) : null;
  const cartSlug = p ? (region === "ua" ? uaSlug(p.slug) : p.slug) : null;
  const hidden = allOptions.length === 0 || !vis.tabVisible("paquetes");
  useEffect(() => { if (hidden) router.replace(`/games/${SLUG}`); }, [hidden, router]);

  // Enlace a un paquete oculto o ya retirado: se queda en la lista, sin nada elegido.
  useEffect(() => {
    if (selected && !p && !hidden && !allOptions.some((o) => o.slug === selected)) window.history.replaceState(null, "", BASE);
  }, [selected, p, hidden, allOptions]);
  // Quien llega desde el enlace viejo (?tab=paquetes) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [platform, setPlatform] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const packRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);

  const name = (o: typeof PAQUETES[number]) => (EN ? o.nameEN || o.name : o.name) ?? "";
  const title = p ? name(p) : "";
  useEffect(() => {
    document.title = p ? `${title} — Fortnite — KidStore` : (EN ? "Bundles — Fortnite — KidStore" : "Paquetes — Fortnite — KidStore");
  }, [p, title, EN]);
  if (hidden) return null;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors((prev) => ({ ...prev, pack: false }));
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
      window.history.replaceState(null, "", BASE);
    }
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.pack = true;
    if (!platform) e.platform = true;
    setErrors(e);
    if (e.pack) {
      setNotice(EN ? "Choose a bundle in step 1." : "Elige un paquete en el paso 1.");
      packRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
      price, priceOld: regionPriceOld(p, region),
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

  const chooseText = EN ? "Choose a bundle" : "Elige un paquete";

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>
        <FortniteTabs tabs={TABS} active="paquetes" />

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <FortniteCrumbs EN={EN} label={EN ? "Bundles" : "Paquetes"} />
          <FortniteHeader rating={<ReviewBadge game="fortnite" EN={EN} href="#resenas" />}
            title={EN ? "Fortnite bundles" : "Paquetes de Fortnite"}
            line={EN ? "Straight to your account · Delivery in 5–10 minutes · Secure payment"
                     : "Directo a tu cuenta · Entrega en 5–10 minutos · Pago seguro"} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step ref={packRef} n={1} title={EN ? "Choose the bundle" : "Elige el paquete"}>
                  {hasUA && <RegionPicker EN={EN} value={region} onChange={pickRegion} />}
                  <OptionGrid
                    label={EN ? "Bundle" : "Paquete"}
                    selected={p?.slug ?? null}
                    onSelect={choose}
                    options={options.map((o) => ({
                      id: o.slug, img: o.img, price: regionPrice(o, region) ?? o.price, priceOld: regionPriceOld(o, region), title: name(o),
                      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
                    }))}
                  />
                  {offerEnd != null && (
                    <p className="text-xs mt-3" style={{ color:"var(--text-muted)" }}>
                      {EN ? <>Bundles marked <b>Sale</b> keep that price until {limaDateTime(offerEnd, true)} (Peru time).</>
                          : <>Los paquetes con la etiqueta <b>Oferta</b> tienen ese precio hasta el {limaDateTime(offerEnd, false)} (hora de Perú).</>}
                    </p>
                  )}
                  {errors.pack && <p className="text-xs mt-2" style={{ color:"#DC2626" }}>{chooseText}</p>}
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
                    { title:"Choose and pay", text:`Pick the bundle, tell us how you sign in and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    viaChat
                      ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
                      : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
                    { title:"Get your bundle", text:"It arrives in your account in 5–10 minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige el paquete, dinos con qué inicias sesión y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    viaChat
                      ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
                      : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
                    { title:"Recibes tu paquete", text:"Llega a tu cuenta en 5–10 minutos." },
                  ]}
                  faqs={EN ? [
                    { q:"Is there any requirement?", a:"No. We only need access to your Epic Games account, or to the account you use to sign in to Fortnite (PlayStation, Xbox, Google…)." },
                    { q:"Why will you ask me for a code?", a:`Many accounts have two-step verification: when we sign in, a code is sent to your email or phone. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} and we finish the order.` },
                    { q:"How long does it take?", a:"5–10 minutes once your payment is confirmed." },
                  ] : [
                    { q:"¿Hay algún requisito?", a:"No. Solo necesitamos acceso a tu cuenta de Epic Games o a la cuenta con la que inicias sesión en Fortnite (PlayStation, Xbox, Google…)." },
                    { q:"¿Por qué me pedirán un código?", a:`Muchas cuentas tienen verificación en dos pasos: al entrar, te llega un código a tu correo o celular. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} y terminamos el pedido.` },
                    { q:"¿Cuánto tarda?", a:"De 5 a 10 minutos una vez confirmado el pago." },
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
                price={price} priceOld={p ? regionPriceOld(p, region) : null}
                inCart={!!cartSlug && isInCart(cartSlug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
                accessSlugs={cartSlug ? [cartSlug] : options.map((o) => o.slug)}
              />
              {region !== "ua" && <NetPromo variant="card" path="/packs" campaign="fortnite-paquete-ficha" />}
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={price} onBuy={onBuy} />
      <Footer />
    </>
  );
}
