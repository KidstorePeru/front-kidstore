"use client";
// Pokémon GO con la plantilla de compra (igual que los pavos de Fortnite y Wild Rift): todo en una página.
//   /games/pokemon-go           → Pokémonedas, nada elegido.
//   /games/pokemon-go/pases     → Pases, nada elegido.
//   /games/pokemon-go/entradas  → Entradas, nada elegido. Sin eventos a la venta (pestaña oculta) lleva a /games/pokemon-go.
//   /games/pokemon-go/<slug>    → esa opción ya elegida, en su grupo.
// Al elegir, la dirección cambia a la de esa opción sin recargar.
// Se pide con qué inicia sesión y el nombre de entrenador (paso 2): el
// acceso a la cuenta se pide DESPUÉS de pagar. Con el interruptor "Pokémon GO" del panel encendido va por el botón seguro del chat del
// pedido (cifrado, se borra al terminar); apagado, por WhatsApp.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Coins, Ticket } from "lucide-react";
import { ENTRADAS, PASES, POKECOINS, type PokemonGoProduct } from "@/data/pokemongo";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useVisibility } from "@/context/VisibilityContext";
import { pageTitle } from "@/lib/gameTitles";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import { useBadge } from "@/i18n";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import PurchasePage, { Unavailable, accessFact } from "@/components/purchase/PurchasePage";
import {
  AccessNotice, ChoiceChips, HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step, StepError, goTo, TextField, type BuyState,
} from "@/components/purchase/PurchaseKit";
import { isBlank } from "@/components/purchase/typed";
import { oneOf } from "@/components/purchase/again";
import { useKeptChoice } from "@/components/purchase/useKeptChoice";
import { usePageFaqs } from "./faqs/usePageFaqs";
import type { PageFaq } from "./faqs/types";

const SLUG = "pokemon-go";
const GAME = { slug: SLUG, name: "Pokémon GO" };
export type PokemonGoGroup = "coins" | "pases" | "entradas";

/** Enlace de cada pestaña (los ids son los del panel de visibilidad). */
export const pokemonGoTabHref = (id: PokemonGoGroup) => (id === "coins" ? `/games/${SLUG}` : `/games/${SLUG}/${id}`);

const PLATFORMS = [
  { id:"ptc", label:"Central de Entrenadores Pokémon", labelEN:"Pokémon Trainer Club", wide: true },
  { id:"facebook", label:"Facebook" }, { id:"google", label:"Google" },
];
const LISTS: Record<PokemonGoGroup, PokemonGoProduct[]> = { coins: POKECOINS, pases: PASES, entradas: ENTRADAS };

export default function PokemonGoBuyClient({ group, slug, faqs }: { group: PokemonGoGroup; slug: string | null; faqs: PageFaq[] }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const pageFaqs = usePageFaqs(SLUG, faqs);
  const { overrides, ready } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.pokemongo); // acceso por el chat del pedido (no WhatsApp)
  const TABS = vis.filterTabs([
    { id:"coins" as const,    icon: Coins,        label: EN ? "PokéCoins" : "Pokémonedas" },
    { id:"pases" as const,    icon: Ticket,       label: EN ? "Passes" : "Pases" },
    { id:"entradas" as const, icon: CalendarDays, label: EN ? "Tickets" : "Entradas" },
  ]).map((t) => ({ ...t, href: pokemonGoTabHref(t.id) }));
  const options = vis.filterProducts(LISTS[group]);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel (o sin productos): se avisa y se ofrecen las demás.
  const hidden = options.length === 0 || !vis.tabVisible(group);
  // Con las entradas ocultas, un enlace viejo lleva al juego. Antes se espera al panel, que puede tenerlas a la vista.
  const goToGame = ready && hidden && group === "entradas";
  useEffect(() => {
    if (goToGame) router.replace(pokemonGoTabHref("coins"));
  }, [goToGame, router]);

  // Quien llega desde el enlace viejo (?tab=…) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [trainer, setTrainer] = useState("");
  const [platform, setPlatform] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  useKeptChoice(`${SLUG}/${group}`, {
    items: LISTS[group], select: setSelected, data: { trainer, platform },
    restore: (d) => { setTrainer(d.trainer); setPlatform(d.platform); },
    fill: (d) => { setTrainer(d.gameName ?? ""); setPlatform(oneOf(PLATFORMS.map((x) => x.id), d.platform)); },
  });
  const optionRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const trainerRef = useRef<HTMLDivElement>(null);

  const coins = group === "coins";
  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  const sectionLabel = coins ? (EN ? "PokéCoins" : "Pokémonedas") : group === "pases" ? (EN ? "Passes" : "Pases") : (EN ? "Tickets" : "Entradas");
  const browserTitle = pageTitle(GAME, group, p);
  useEffect(() => { document.title = browserTitle; }, [browserTitle]);
  if (hidden) return <Unavailable game={GAME} others={TABS.filter((t) => t.id !== group)} />;

  const state: BuyState = !p ? "choose" : platform && !isBlank(trainer) ? "ready" : "data";
  // Los pases GO Deluxe son ilustraciones apaisadas: llenan el recuadro.
  const fit = (s: string) => (s.startsWith("pase-go-deluxe") ? "cover" as const : undefined);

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
    if (isBlank(trainer)) e.trainer = true;
    if (!platform) e.platform = true;
    setErrors(e);
    if (e.option) {
      setNotice(EN ? `${chooseText} in step 1.` : `${chooseText} en el paso 1.`);
      goTo(optionRef.current, "start");
      return false;
    }
    if (e.platform) {
      setNotice(EN ? "Tell us how you sign in to Pokémon GO (step 2)." : "Dinos con qué inicias sesión en Pokémon GO (paso 2).");
      goTo(detailsRef.current, "start");
      return false;
    }
    if (e.trainer) {
      setNotice(EN ? "Enter your trainer name." : "Escribe tu nombre de entrenador.");
      goTo(trainerRef.current, "center");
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
    <PurchasePage
      game={GAME} section={sectionLabel} tabs={TABS} activeTab={group}
      title={coins ? (EN ? "Pokémon GO PokéCoins top-up" : "Recarga de Pokémonedas de Pokémon GO")
        : group === "pases" ? (EN ? "Pokémon GO passes" : "Pases de Pokémon GO")
        : (EN ? "Pokémon GO event tickets" : "Entradas de eventos de Pokémon GO")}
      facts={[
        { icon: "fast", text: EN ? "In minutes" : "En minutos" },
        accessFact(EN, viaChat, true),
        { icon: "region", text: EN ? "Any region" : "Cualquier región" },
      ]}
      steps={<>
        <Step ref={optionRef} n={1} done={!!p} title={coins ? (EN ? "Choose the amount" : "Elige la cantidad")
          : group === "pases" ? (EN ? "Choose the pass" : "Elige el pase") : (EN ? "Choose the ticket" : "Elige la entrada")}>
          <OptionGrid
            label={sectionLabel}
            selected={p?.slug ?? null}
            onSelect={choose}
            options={options.map((o) => ({
              id: o.slug, img: o.img, imgFit: fit(o.slug), price: o.price, priceOld: o.priceOld,
              title: EN ? o.nameEN || o.name : o.name,
              badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
            }))}
          />
          {errors.option && <StepError>{chooseText}</StepError>}
        </Step>

        <Step ref={detailsRef} n={2} title={EN ? "Your details" : "Tus datos"} done={!!platform && !isBlank(trainer)}>
          <div className="space-y-4">
            <ChoiceChips
              label={EN ? "How do you sign in to Pokémon GO?" : "¿Con qué inicias sesión en Pokémon GO?"}
              value={platform}
              onChange={(id) => { setPlatform(id); setErrors((prev) => ({ ...prev, platform: false })); setNotice(null); }}
              error={errors.platform ? (EN ? "Choose one option" : "Elige una opción") : undefined}
              options={PLATFORMS.map((pl) => ({ id: pl.id, label: EN ? pl.labelEN ?? pl.label : pl.label, wide: pl.wide, icon: <PlatformIcon id={pl.id} size={18} /> }))}
            />
            <div ref={trainerRef} className="max-w-xl scroll-mt-40">
              <TextField id="pgo-trainer" label={EN ? "Your trainer name" : "Tu nombre de entrenador"} value={trainer} autoComplete="off"
                placeholder={EN ? "Your name in Pokémon GO" : "Tu nombre en Pokémon GO"}
                onChange={(v) => { setTrainer(v); setErrors((prev) => ({ ...prev, trainer: false })); setNotice(null); }}
                error={errors.trainer ? (EN ? "Enter your trainer name" : "Escribe tu nombre de entrenador") : undefined}
                hint={EN ? "So we can check it's the right account." : "Para comprobar que entramos a la cuenta correcta."} />
            </div>
            <AccessNotice viaChat={viaChat} EN={EN} account="Pokémon GO" />
          </div>
        </Step>
      </>}
      how={<HowItWorks
          steps={EN ? [
            { title:"Choose and pay", text:`Pick the ${what}, tell us your trainer name and how you sign in, and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
            viaChat
              ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
              : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
            { title: coins ? "Get your PokéCoins" : group === "pases" ? "Get your pass" : "Get your ticket", text: coins ? "They arrive in your account within minutes." : "It arrives in your account within minutes." },
          ] : [
            { title:"Eliges y pagas", text:`Elige ${coins ? "la cantidad" : group === "pases" ? "el pase" : "la entrada"}, dinos tu nombre de entrenador y con qué inicias sesión, y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
            viaChat
              ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
              : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
            { title: coins ? "Recibes tus Pokémonedas" : group === "pases" ? "Recibes tu pase" : "Recibes tu entrada", text: coins ? "Llegan a tu cuenta en pocos minutos." : "Llega a tu cuenta en pocos minutos." },
          ]}
          faqs={[...(EN ? [
            { q:"What do you need from my account?", a:"Your trainer name and the account you sign in with (Pokémon Trainer Club, Facebook or Google). Accounts from any region." },
            { q:"Why will you ask me for a code?", a:`Many accounts have two-step verification: when we sign in, a code is sent to your email or phone. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} and we finish the delivery.` },
            ...(coins ? [{ q:"What is the bonus?", a:"Some amounts come with extra PokéCoins: for example, 1,300 + 100 bonus PokéCoins." }] : []),
          ] : [
            { q:"¿Qué necesitan de mi cuenta?", a:"Tu nombre de entrenador y la cuenta con la que inicias sesión (Central de Entrenadores Pokémon, Facebook o Google). Sirve para cuentas de cualquier región." },
            { q:"¿Por qué me pedirán un código?", a:`Muchas cuentas tienen verificación en dos pasos: al entrar, te llega un código a tu correo o celular. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} y terminamos la entrega.` },
            ...(coins ? [{ q:"¿Qué es el bono?", a:"Algunas cantidades traen Pokémonedas extra: por ejemplo, 1.300 + 100 Pokémonedas de bono." }] : []),
          ]), ...pageFaqs]}
        />}
      summary={
        <OrderSummary
          img={p?.img} imgFit={p ? fit(p.slug) : undefined} title={p ? title : chooseText} state={state}
          rows={p ? [
            ...(gets && gets !== title ? [{ label: EN ? "You get" : "Recibes", value: gets }] : []),
            { label: EN ? "Region" : "Región", value: "Global" },
            { label: EN ? "Delivery" : "Entrega", value: EN ? "In minutes" : "En minutos" },
          ] : []}
          price={p?.price ?? null} priceOld={p?.priceOld ?? null}
          inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
          onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
          accessSlugs={p ? [p.slug] : options.map((o) => o.slug)}
        />
      }
      bar={<MobileBuyBar title={p ? title : chooseText} price={p?.price ?? null} state={state} onBuy={onBuy} />}
    />
  );
}
