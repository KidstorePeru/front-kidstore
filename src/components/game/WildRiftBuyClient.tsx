"use client";
// Wild Rift con la plantilla de compra (igual que los pavos de Fortnite): todo en una página.
//   /games/wild-rift           → Wild Cores, nada elegido (pestaña "Wild Cores").
//   /games/wild-rift/paquetes  → Paquetes, nada elegido.
//   /games/wild-rift/<slug>    → esa opción ya elegida, en su grupo.
// Al elegir, la dirección cambia a la de esa opción sin recargar.
// Solo se pregunta con qué inicia sesión: el acceso a la cuenta se pide DESPUÉS de pagar (muchas
// cuentas tienen verificación en dos pasos). Con el interruptor "Wild Rift" del panel encendido se
// envía con el botón seguro del chat del pedido (cifrado, se borra al terminar); apagado, por
// WhatsApp. Solo cuentas de Latinoamérica: en Wild Rift no hay LAN y LAS (eso es de League of Legends en PC).
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Coins, Globe2, Package } from "lucide-react";
import { BUNDLES, WILD_CORES, type WildRiftProduct } from "@/data/wildrift";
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
  AccessNotice, ChoiceChips, HowItWorks, MobileBuyBar, NoticeBox, OptionGrid, OrderSummary, Step, StepError, goTo, type BuyState,
} from "@/components/purchase/PurchaseKit";
import { oneOf } from "@/components/purchase/again";
import { useKeptChoice } from "@/components/purchase/useKeptChoice";
import { usePageFaqs } from "./faqs/usePageFaqs";
import type { PageFaq } from "./faqs/types";

const SLUG = "wild-rift";
const GAME = { slug: SLUG, name: "Wild Rift" };
export type WildRiftGroup = "cores" | "bundles";

/** Enlace de cada pestaña (los ids son los del panel de visibilidad). */
export const wildRiftTabHref = (id: WildRiftGroup) => (id === "cores" ? `/games/${SLUG}` : `/games/${SLUG}/paquetes`);

const PLATFORMS = [
  { id:"riot", label:"Riot" }, { id:"google", label:"Google" }, { id:"facebook", label:"Facebook" },
  { id:"xbox", label:"Xbox" },
];

/** 20.000 o más se entregan en varias recargas de 10.000 (p. ej. 30.000 = 3 recargas). */
function topUps(p: WildRiftProduct | null): number {
  const n = p?.productType === "wild-cores" ? Number(p.slug.replace(/\D/g, "")) : 0;
  return n > 10000 ? Math.round(n / 10000) : 0;
}

export default function WildRiftBuyClient({ group, slug, faqs }: { group: WildRiftGroup; slug: string | null; faqs: PageFaq[] }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();
  const cores = group === "cores";

  const vis = useGameVisibility(SLUG);
  const pageFaqs = usePageFaqs(SLUG, faqs);
  const { overrides } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.wildrift); // acceso por el chat del pedido (no WhatsApp)
  const TABS = vis.filterTabs([
    { id:"cores" as const,   icon: Coins,   label:"Wild Cores" },
    { id:"bundles" as const, icon: Package, label: EN ? "Bundles" : "Paquetes" },
  ]).map((t) => ({ ...t, href: wildRiftTabHref(t.id) }));
  const options = vis.filterProducts(cores ? WILD_CORES : BUNDLES);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel (o sin productos): se avisa y se ofrece la otra.
  const hidden = options.length === 0 || !vis.tabVisible(group);

  // Quien llega desde el enlace viejo (?tab=…) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [platform, setPlatform] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  useKeptChoice(`${SLUG}/${group}`, {
    items: cores ? WILD_CORES : BUNDLES, select: setSelected, data: platform, restore: setPlatform, fill: (d) => setPlatform(oneOf(PLATFORMS.map((x) => x.id), d.platform)),
  });
  const optionRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);

  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  const sectionLabel = cores ? "Wild Cores" : (EN ? "Bundles" : "Paquetes");
  const browserTitle = pageTitle(GAME, group, p);
  useEffect(() => { document.title = browserTitle; }, [browserTitle]);
  if (hidden) return <Unavailable game={GAME} others={TABS.filter((t) => t.id !== group)} />;

  const state: BuyState = !p ? "choose" : platform ? "ready" : "data";

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors((prev) => ({ ...prev, option: false }));
    setNotice(null);
    window.history.replaceState(null, "", `/games/${SLUG}/${next}`);
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.option = true;
    if (!platform) e.platform = true;
    setErrors(e);
    if (e.option) {
      setNotice(cores ? (EN ? "Choose an amount in step 1." : "Elige una cantidad en el paso 1.")
                      : (EN ? "Choose a bundle in step 1." : "Elige un paquete en el paso 1."));
      goTo(optionRef.current, "start");
      return false;
    }
    if (e.platform) {
      setNotice(EN ? "Tell us how you sign in to Wild Rift (step 2)." : "Dinos con qué inicias sesión en Wild Rift (paso 2).");
      goTo(detailsRef.current, "start");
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
      region: p.region, format: p.format, tabLabel: p.tabLabel,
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
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: "Wild Rift", gameSlug: SLUG,
    });
  }

  const chooseText = cores ? (EN ? "Choose an amount" : "Elige una cantidad") : (EN ? "Choose a bundle" : "Elige un paquete");
  const parts = topUps(p);
  const what = cores ? "Wild Cores" : (EN ? "bundle" : "paquete");

  return (
    <PurchasePage
      game={GAME} section={sectionLabel} tabs={TABS} activeTab={group}
      title={cores ? (EN ? "Wild Rift Wild Cores top-up" : "Recarga de Wild Cores de Wild Rift")
                   : (EN ? "Wild Rift bundles" : "Paquetes de Wild Rift")}
      facts={[
        { icon: "fast", text: EN ? "In 5–10 minutes" : "En 5–10 minutos" },
        accessFact(EN, viaChat, true),
        { icon: "region", text: EN ? "Latin America accounts only" : "Solo cuentas de Latinoamérica" },
      ]}
      steps={<>
        <Step ref={optionRef} n={1} title={cores ? (EN ? "Choose the amount" : "Elige la cantidad") : (EN ? "Choose the bundle" : "Elige el paquete")} done={!!p}>
          <OptionGrid
            label={cores ? (EN ? "Wild Cores amount" : "Cantidad de Wild Cores") : (EN ? "Bundle" : "Paquete")}
            selected={p?.slug ?? null}
            onSelect={choose}
            options={options.map((o) => ({
              id: o.slug, img: o.img, price: o.price, priceOld: o.priceOld,
              title: EN ? o.nameEN || o.name : o.name,
              badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
            }))}
          />
          {errors.option && <StepError>{chooseText}</StepError>}
        </Step>

        <Step ref={detailsRef} n={2} title={EN ? "Your details" : "Tus datos"} done={!!platform}>
          <div className="space-y-4">
            <ChoiceChips
              label={EN ? "How do you sign in to Wild Rift?" : "¿Con qué inicias sesión en Wild Rift?"}
              value={platform}
              onChange={(id) => { setPlatform(id); setErrors((prev) => ({ ...prev, platform: false })); setNotice(null); }}
              error={errors.platform ? (EN ? "Choose one option" : "Elige una opción") : undefined}
              options={PLATFORMS.map((pl) => ({ id: pl.id, label: pl.label, icon: <PlatformIcon id={pl.id} size={18} /> }))}
            />
            <NoticeBox tone="warn" icon={<Globe2 size={19} />}
              title={EN ? "Latin America accounts only" : "Solo cuentas de Latinoamérica"}>
              {EN ? "Your account must be from the Latin America region. We can't top up accounts from other regions."
                  : "Tu cuenta debe ser de la región Latinoamérica. No podemos recargar cuentas de otras regiones."}
            </NoticeBox>
            <AccessNotice viaChat={viaChat} EN={EN} account="Wild Rift" />
          </div>
        </Step>
      </>}
      how={<HowItWorks
          steps={EN ? [
            { title:"Choose and pay", text:`Pick the ${cores ? "amount" : "bundle"}, tell us how you sign in and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
            viaChat
              ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
              : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
            { title:`Get your ${what}`, text: cores ? "They arrive in your account in 5–10 minutes." : "It arrives in your account in 5–10 minutes." },
          ] : [
            { title:"Eliges y pagas", text:`Elige ${cores ? "la cantidad" : "el paquete"}, dinos con qué inicias sesión y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
            viaChat
              ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
              : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
            { title: cores ? "Recibes tus Wild Cores" : "Recibes tu paquete", text: cores ? "Llegan a tu cuenta en 5–10 minutos." : "Llega a tu cuenta en 5–10 minutos." },
          ]}
          faqs={[...(EN ? [
            { q:"Is there any requirement?", a:"Your account must be from Latin America, and we need access to the account you use to sign in to Wild Rift (Riot, Google, Facebook or Xbox)." },
            { q:"Why will you ask me for a code?", a:`Many accounts have two-step verification: when we sign in, a code is sent to your email or phone. You send it to us ${viaChat ? "in your order chat" : "on WhatsApp"} and we finish the top-up.` },
            ...(cores ? [{ q:"How are 20,000 or more delivered?", a:"In several top-ups of 10,000. For example, 30,000 = 3 top-ups of 10,000." }] : []),
          ] : [
            { q:"¿Hay algún requisito?", a:"Que tu cuenta sea de Latinoamérica y darnos acceso a la cuenta con la que inicias sesión en Wild Rift (Riot, Google, Facebook o Xbox)." },
            { q:"¿Por qué me pedirán un código?", a:`Muchas cuentas tienen verificación en dos pasos: al entrar, te llega un código a tu correo o celular. Nos lo pasas ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"} y terminamos la recarga.` },
            ...(cores ? [{ q:"¿Cómo se entregan 20.000 o más?", a:"En varias recargas de 10.000. Por ejemplo, 30.000 = 3 recargas de 10.000." }] : []),
          ]), ...pageFaqs]}
        />}
      summary={
        <OrderSummary
          img={p?.img} title={p ? title : chooseText} state={state}
          rows={p ? [
            { label: EN ? "Region" : "Región", value: EN ? "Latin America" : "Latinoamérica" },
            ...(parts ? [{ label: EN ? "Delivered as" : "Se entrega en", value: EN ? `${parts} top-ups of 10,000` : `${parts} recargas de 10.000` }] : []),
            { label: EN ? "Delivery" : "Entrega", value: EN ? "5–10 minutes" : "5–10 minutos" },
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
