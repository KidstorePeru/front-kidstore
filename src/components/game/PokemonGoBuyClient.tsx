"use client";
// Pokémon GO con la plantilla de compra (igual que los pavos de Fortnite y Wild Rift): todo en una página.
//   /games/pokemon-go           → Pokémonedas, nada elegido.
//   /games/pokemon-go/pases     → Pases, nada elegido.
//   /games/pokemon-go/entradas  → Entradas, nada elegido.
//   /games/pokemon-go/<slug>    → esa opción ya elegida, en su grupo.
// Al elegir, la dirección cambia a la de esa opción sin recargar.
// Se pide con qué inicia sesión (paso 2) y el nombre de entrenador (en el resumen del pedido): el
// acceso a la cuenta se pide DESPUÉS de pagar. Con el interruptor "Pokémon GO" del panel encendido va por el botón seguro del chat del
// pedido (cifrado, se borra al terminar); apagado, por WhatsApp.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { ENTRADAS, PASES, POKECOINS, type PokemonGoProduct } from "@/data/pokemongo";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import { useBadge } from "@/i18n";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import {
  AccessNotice, ChoiceChips, HowItWorks, MobileBuyBar, OptionGrid, OrderSummary,
  PurchaseCrumbs, PurchaseHeader, PurchaseTabs, Step, TextField,
} from "@/components/purchase/PurchaseKit";

const SLUG = "pokemon-go";
export type PokemonGoGroup = "coins" | "pases" | "entradas";

/** Enlace de cada pestaña (los ids son los del panel de visibilidad). */
export const pokemonGoTabHref = (id: PokemonGoGroup) => (id === "coins" ? `/games/${SLUG}` : `/games/${SLUG}/${id}`);

const PLATFORMS = [
  { id:"ptc", label:"Central de Entrenadores Pokémon", labelEN:"Pokémon Trainer Club", wide: true },
  { id:"facebook", label:"Facebook" }, { id:"google", label:"Google" },
];
const LISTS: Record<PokemonGoGroup, PokemonGoProduct[]> = { coins: POKECOINS, pases: PASES, entradas: ENTRADAS };

export default function PokemonGoBuyClient({ group, slug }: { group: PokemonGoGroup; slug: string | null }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const { overrides } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.pokemongo); // acceso por el chat del pedido (no WhatsApp)
  const TABS = vis.filterTabs([
    { id:"coins" as const,    label: EN ? "🪙 PokéCoins" : "🪙 Pokémonedas" },
    { id:"pases" as const,    label: EN ? "🎟️ Passes" : "🎟️ Pases" },
    { id:"entradas" as const, label: EN ? "🎫 Tickets" : "🎫 Entradas" },
  ]).map((t) => ({ ...t, href: pokemonGoTabHref(t.id) }));
  const options = vis.filterProducts(LISTS[group]);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel (o sin productos): a otra pestaña, o a la lista de juegos.
  const hidden = options.length === 0 || !vis.tabVisible(group);
  const fallback = TABS.find((t) => t.id !== group)?.href ?? "/games";
  useEffect(() => { if (hidden) router.replace(fallback); }, [hidden, fallback, router]);

  // Quien llega desde el enlace viejo (?tab=…) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [trainer, setTrainer] = useState("");
  const [platform, setPlatform] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const optionRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const trainerRef = useRef<HTMLDivElement>(null);

  const coins = group === "coins";
  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  const sectionLabel = coins ? (EN ? "PokéCoins" : "Pokémonedas") : group === "pases" ? (EN ? "Passes" : "Pases") : (EN ? "Tickets" : "Entradas");
  useEffect(() => {
    document.title = `${p ? p.name : sectionLabel} — Pokémon GO — KidStore`;
  }, [p, sectionLabel]);
  if (hidden) return null;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors((prev) => ({ ...prev, option: false }));
    setNotice(null);
    window.history.replaceState(null, "", `/games/${SLUG}/${next}`);
  }

  const chooseText = coins ? (EN ? "Choose an amount" : "Elige una cantidad")
    : group === "pases" ? (EN ? "Choose a pass" : "Elige un pase") : (EN ? "Choose a ticket" : "Elige una entrada");

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.option = true;
    if (!trainer.trim()) e.trainer = true;
    if (!platform) e.platform = true;
    setErrors(e);
    if (e.option) {
      setNotice(EN ? `${chooseText} in step 1.` : `${chooseText} en el paso 1.`);
      optionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.platform) {
      setNotice(EN ? "Tell us how you sign in to Pokémon GO (step 2)." : "Dinos con qué inicias sesión en Pokémon GO (paso 2).");
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.trainer) {
      setNotice(EN ? "Enter your trainer name." : "Escribe tu nombre de entrenador.");
      trainerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      trainerRef.current?.querySelector("input")?.focus({ preventScroll: true });
      return false;
    }
    setNotice(null);
    return true;
  }

  function addToCart(bump = true) {
    if (!p) return;
    addItem({
      slug: p.slug, name: title, img: p.img,
      price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: EN ? p.tabLabelEN || p.tabLabel : p.tabLabel,
      orderData: { gameName: trainer.trim(), platform: platform ?? undefined },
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
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: "Pokémon GO", gameSlug: SLUG,
    });
  }

  // Lo que recibe (las Pokémonedas con bono lo dicen aquí: "1.300 + 100 Pokémonedas de bono").
  const gets = p && (EN ? p.amountEN : p.amount);
  const what = coins ? (EN ? "PokéCoins" : "Pokémonedas") : group === "pases" ? (EN ? "pass" : "pase") : (EN ? "ticket" : "entrada");

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>

        {TABS.length > 1 && <PurchaseTabs tabs={TABS} active={group} />}

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <PurchaseCrumbs EN={EN} game="Pokémon GO" href={`/games/${SLUG}`} label={sectionLabel} />
          <PurchaseHeader rating={<ReviewBadge game="pokemon-go" EN={EN} href="#resenas" />}
            title={coins ? (EN ? "Pokémon GO PokéCoins top-up" : "Recarga de Pokémonedas de Pokémon GO")
              : group === "pases" ? (EN ? "Pokémon GO passes" : "Pases de Pokémon GO")
              : (EN ? "Pokémon GO event tickets" : "Entradas de eventos de Pokémon GO")}
            line={EN ? "Straight to your account · Delivery in minutes · Any region"
                     : "Directo a tu cuenta · Entrega en minutos · Cualquier región"} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step ref={optionRef} n={1} title={coins ? (EN ? "Choose the amount" : "Elige la cantidad")
                  : group === "pases" ? (EN ? "Choose the pass" : "Elige el pase") : (EN ? "Choose the ticket" : "Elige la entrada")}>
                  <OptionGrid
                    label={sectionLabel}
                    selected={p?.slug ?? null}
                    onSelect={choose}
                    options={options.map((o) => ({
                      id: o.slug, img: o.img, price: o.price, priceOld: o.priceOld,
                      title: EN ? o.nameEN || o.name : o.name,
                      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
                    }))}
                  />
                  {errors.option && <p className="text-xs mt-2" style={{ color:"#DC2626" }}>{chooseText}</p>}
                </Step>
              </div>

              <div className="order-2">
                <Step ref={detailsRef} n={2} title={EN ? "Your account" : "Tu cuenta"}>
                  <div>
                    <ChoiceChips
                      label={EN ? "How do you sign in to Pokémon GO?" : "¿Con qué inicias sesión en Pokémon GO?"}
                      value={platform}
                      onChange={(id) => { setPlatform(id); setErrors((prev) => ({ ...prev, platform: false })); setNotice(null); }}
                      error={errors.platform ? (EN ? "Choose one option" : "Elige una opción") : undefined}
                      options={PLATFORMS.map((pl) => ({ id: pl.id, label: EN ? pl.labelEN ?? pl.label : pl.label, wide: pl.wide, icon: <PlatformIcon id={pl.id} size={18} /> }))}
                    />
                  </div>
                  <AccessNotice viaChat={viaChat} EN={EN} account="Pokémon GO" />
                </Step>
              </div>

              <div className="order-4">
                <HowItWorks
                  steps={EN ? [
                    { title:"Choose and pay", text:`Pick the ${what}, tell us your trainer name and how you sign in, and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    viaChat
                      ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
                      : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
                    { title: coins ? "Get your PokéCoins" : group === "pases" ? "Get your pass" : "Get your ticket", text:"It arrives in your account within minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige ${coins ? "la cantidad" : group === "pases" ? "el pase" : "la entrada"}, dinos tu nombre de entrenador y con qué inicias sesión, y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    viaChat
                      ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
                      : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
                    { title: coins ? "Recibes tus Pokémonedas" : group === "pases" ? "Recibes tu pase" : "Recibes tu entrada", text:"Llega a tu cuenta en pocos minutos." },
                  ]}
                  faqs={EN ? [
                    { q:"What do you need from my account?", a:"Your trainer name and the account you sign in with (Pokémon Trainer Club, Facebook or Google). Accounts from any region." },
                    { q:"Why will you ask me for a code?", a:`Many accounts have two-step verification: when we sign in, a code is sent to your email or phone. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} and we finish the delivery.` },
                    ...(coins ? [{ q:"What is the bonus?", a:"Some amounts come with extra PokéCoins: for example, 1,300 + 100 bonus PokéCoins." }] : []),
                  ] : [
                    { q:"¿Qué necesitan de mi cuenta?", a:"Tu nombre de entrenador y la cuenta con la que inicias sesión (Central de Entrenadores Pokémon, Facebook o Google). Sirve para cuentas de cualquier región." },
                    { q:"¿Por qué me pedirán un código?", a:`Muchas cuentas tienen verificación en dos pasos: al entrar, te llega un código a tu correo o celular. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} y terminamos la entrega.` },
                    ...(coins ? [{ q:"¿Qué es el bono?", a:"Algunas cantidades traen Pokémonedas extra: por ejemplo, 1.300 + 100 Pokémonedas de bono." }] : []),
                  ]}
                />
              </div>

              <div className="order-5 empty:hidden">
                <CustomerReviews EN={EN} game="pokemon-go" gameName="Pokémon GO" />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText}
                rows={[
                  ...(gets && gets !== title ? [{ label: EN ? "You get" : "Recibes", value: gets }] : []),
                  { label: EN ? "Region" : "Región", value: "Global" },
                  { label: EN ? "Delivery" : "Entrega", value: EN ? "In minutes" : "En minutos" },
                ]}
                price={p?.price ?? null} priceOld={p?.priceOld ?? null}
                inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
                accessSlugs={p ? [p.slug] : options.map((o) => o.slug)}
              >
                <div ref={trainerRef} className="scroll-mt-40">
                  <TextField id="pgo-trainer" label={EN ? "Your trainer name" : "Tu nombre de entrenador"} value={trainer} autoComplete="off"
                    placeholder={EN ? "Your name in Pokémon GO" : "Tu nombre en Pokémon GO"}
                    onChange={(v) => { setTrainer(v); setErrors((prev) => ({ ...prev, trainer: false })); setNotice(null); }}
                    error={errors.trainer ? (EN ? "Enter your trainer name" : "Escribe tu nombre de entrenador") : undefined}
                    hint={EN ? "So we can check it's the right account." : "Para comprobar que entramos a la cuenta correcta."} />
                </div>
              </OrderSummary>
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={p?.price ?? null} onBuy={onBuy} />
      <Footer />
    </>
  );
}
