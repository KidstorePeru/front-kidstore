"use client";
// Pases y Club de Fortnite: todo en una sola página (misma plantilla que la recarga de pavos).
//   /games/fortnite/pases           → nada elegido (a esta lleva la pestaña "Pases").
//   /games/fortnite/<slug>          → ese pase o Club ya elegido.
// Cada producto se entrega distinto, y el paso 2 pide solo lo necesario:
//   Pases       → regalo dentro de Fortnite: se pide el Epic ID (amistad de 48 h, sin contraseña).
//   Club Global → acceso a la cuenta de Epic (después de pagar): solo con qué inicia sesión.
//   Club Xbox   → meses (1, 3 o 6) y acceso a la cuenta de Xbox vinculada (después de pagar).
// El acceso va por el chat seguro del pedido o por WhatsApp, según el interruptor "Pases y Club".
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { BATTLE_PASSES, CLUB, isOnSale, type FortniteProduct } from "@/data/fortnite";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS } from "@/lib/paymentProof";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import { getTabs } from "@/components/game/FortniteProductClient";
import {
  AccessNotice, FortniteCrumbs, FortniteHeader, FortniteTabs, GiftNotice, InfoList, PlatformChips,
} from "@/components/game/FortnitePurchaseParts";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import {
  HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step, TextField, type PurchaseOption,
} from "@/components/purchase/PurchaseKit";

const SLUG = "fortnite";
const BASE = `/games/${SLUG}/pases`;
const CREW_URL = "https://www.fortnite.com/fortnite-crew-subscription";

export default function FortnitePasesClient({ slug }: { slug: string | null }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const clock = useFortniteClock();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const { overrides } = useVisibility();
  const viaChat = overrides[PROOF_FLOW_KEYS.pases] === true; // acceso por el chat del pedido (no WhatsApp)
  const TABS = getTabs(lang, vis.tabVisible);
  const onSale = (o: FortniteProduct) => isOnSale(o, clock);
  const passes = vis.filterProducts(BATTLE_PASSES).filter(onSale);
  const club = vis.filterProducts(CLUB).filter(onSale);
  const all = [...passes, ...club];
  const [selected, setSelected] = useState<string | null>(slug);
  const p = all.find((o) => o.slug === selected) ?? null;
  const type = p?.productType ?? null;
  const gift = type === "battle-pass";
  const hidden = all.length === 0 || !vis.tabVisible("pases");
  useEffect(() => { if (hidden) router.replace(`/games/${SLUG}`); }, [hidden, router]);

  // Enlace a un producto oculto o retirado: se queda en la lista, sin nada elegido.
  useEffect(() => {
    if (selected && !p && !hidden) window.history.replaceState(null, "", BASE);
  }, [selected, p, hidden]);
  // Quien llega desde el enlace viejo (?tab=pases) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [months, setMonths] = useState<number | null>(null);
  const [platform, setPlatform] = useState<string | null>(null);
  const [epicId, setEpicId] = useState("");
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const pickRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);

  // Club Xbox: el precio depende de los meses (por defecto, la primera opción).
  const monthOpts = p?.monthOptions ?? [];
  const monthOpt = monthOpts.find((m) => m.months === months) ?? monthOpts[0] ?? null;
  const monthLabel = monthOpt ? (EN ? monthOpt.labelEN : monthOpt.label) : "";
  const price = monthOpt?.price ?? p?.price ?? null;
  const priceOld = monthOpt?.priceOld ?? p?.priceOld ?? null;

  const name = (o: FortniteProduct) => (EN ? o.nameEN || o.name : o.name) ?? "";
  const sub = (o: FortniteProduct) => (EN ? o.subtitleEN || o.subtitle : o.subtitle) ?? "";
  const title = !p ? "" : type === "club-xbox"
    ? `${name(p)} ${monthLabel} (Xbox)`.replace(/\s+/g, " ").trim()
    : type === "club-turquia" ? `${name(p)} (${sub(p)})` : name(p);

  const docName = p ? name(p) : null;
  useEffect(() => {
    document.title = docName ? `${docName} — Fortnite — KidStore` : (EN ? "Passes and Crew — Fortnite — KidStore" : "Pases y Club — Fortnite — KidStore");
  }, [docName, EN]);
  if (hidden) return null;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors({});
    setNotice(null);
    window.history.replaceState(null, "", `/games/${SLUG}/${next}`);
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.pick = true;
    else if (gift && !epicId.trim()) e.epicId = true;
    else if (type === "club-turquia" && !platform) e.platform = true;
    setErrors(e);
    if (e.pick) {
      setNotice(EN ? "Choose a pass or the Crew in step 1." : "Elige un pase o el Club en el paso 1.");
      pickRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.epicId || e.platform) {
      setNotice(e.epicId
        ? (EN ? "Write your Epic ID (step 2)." : "Escribe tu Epic ID (paso 2).")
        : (EN ? "Tell us how you sign in to Fortnite (step 2)." : "Dinos con qué inicias sesión en Fortnite (paso 2)."));
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    setNotice(null);
    return true;
  }

  function addToCart() {
    if (!p || price == null || priceOld == null) return;
    addItem({
      slug: p.slug, name: title, img: p.img, price, priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel,
      orderData: gift
        ? { gameName: epicId.trim() }
        : { platform: type === "club-xbox" ? "xbox" : platform ?? undefined, months: monthOpt?.months },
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
    if (!p || price == null || priceOld == null) return;
    toggleWish({
      slug: p.slug, name: title, img: p.img, price, priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: "Fortnite", gameSlug: SLUG,
    });
  }

  const toOption = (o: FortniteProduct): PurchaseOption => {
    const from = o.monthOptions?.[0];
    return {
      id: o.slug, img: o.img, title: name(o), subtitle: sub(o) || undefined,
      price: from?.price ?? o.price, priceOld: from?.priceOld ?? o.priceOld,
      pricePrefix: o.monthOptions && o.monthOptions.length > 1 ? (EN ? "From" : "Desde") : undefined,
      imgFit: o.productType === "battle-pass" ? "contain" : undefined,
      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
    };
  };

  const chooseText = EN ? "Choose a pass" : "Elige un pase";
  const crewIncludes = EN ? [
    "Monthly bundle: a new outfit plus pickaxe, glider, emote and more",
    "Full access to the current Battle Pass",
    "1,000 V-Bucks",
    "Rocket Pass Premium for Rocket League",
    "Exclusive Crew styles",
  ] : [
    "Paquete mensual: un atuendo nuevo más pico, ala delta, gesto y más",
    "Acceso completo al Pase de batalla actual",
    "1.000 paVos",
    "Rocket Pass Premium para Rocket League",
    "Estilos exclusivos del Club",
  ];

  const rows = !p ? [] : gift ? [
    { label: EN ? "Delivery" : "Entrega", value: EN ? "Gift in Fortnite" : "Regalo en Fortnite" },
    { label: EN ? "Time" : "Tiempo", value: EN ? "Immediate or up to 48 h" : "Inmediata o hasta 48 h" },
  ] : [
    ...(type === "club-xbox" ? [
      { label: EN ? "Duration" : "Duración", value: monthLabel },
      { label: EN ? "Activation" : "Activación", value: EN ? "Through Xbox" : "Vía Xbox" },
    ] : [{ label: EN ? "Region" : "Región", value: "Global" }]),
    { label: EN ? "Delivery" : "Entrega", value: EN ? "5–10 minutes" : "5–10 minutos" },
  ];

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>
        <FortniteTabs tabs={TABS} active="pases" />

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <FortniteCrumbs EN={EN} label={EN ? "Passes" : "Pases"} />
          <FortniteHeader
            title={EN ? "Fortnite passes and Crew" : "Pases y Club de Fortnite"}
            line={EN ? "Passes arrive as an in-game gift · The Crew is activated on your account · Secure payment"
                     : "Los pases llegan como regalo en el juego · El Club se activa en tu cuenta · Pago seguro"} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step ref={pickRef} n={1} title={EN ? "Choose what you want" : "Elige qué quieres"}>
                  {passes.length > 0 && (
                    <div>
                      {club.length > 0 && (
                        <p className="text-sm font-semibold mb-2" style={{ color:"var(--text)" }}>
                          {EN ? "Passes" : "Pases"}
                          <span className="font-normal" style={{ color:"var(--text-subtle)" }}> · {EN ? "sent as a gift" : "se envían como regalo"}</span>
                        </p>
                      )}
                      <OptionGrid label={EN ? "Passes" : "Pases"} selected={p?.slug ?? null} onSelect={choose}
                        options={passes.map(toOption)} />
                    </div>
                  )}
                  {club.length > 0 && (
                    <div className={passes.length > 0 ? "mt-5" : ""}>
                      {passes.length > 0 && (
                        <p className="text-sm font-semibold mb-2" style={{ color:"var(--text)" }}>
                          {EN ? "Fortnite Crew" : "Club de Fortnite"}
                          <span className="font-normal" style={{ color:"var(--text-subtle)" }}> · {EN ? "monthly subscription" : "suscripción mensual"}</span>
                        </p>
                      )}
                      <OptionGrid label={EN ? "Fortnite Crew" : "Club de Fortnite"} selected={p?.slug ?? null} onSelect={choose}
                        options={club.map(toOption)} />
                    </div>
                  )}
                  {errors.pick && <p className="text-xs mt-2" style={{ color:"#DC2626" }}>{EN ? "Choose one option" : "Elige una opción"}</p>}

                  {type === "club-xbox" && monthOpts.length > 0 && (
                    <div className="mt-5">
                      <p className="text-sm font-semibold mb-2" style={{ color:"var(--text)" }}>{EN ? "How many months?" : "¿Cuántos meses?"}</p>
                      <OptionGrid label={EN ? "Subscription duration" : "Duración de la suscripción"}
                        selected={monthOpt ? String(monthOpt.months) : null}
                        onSelect={(id) => { setMonths(Number(id)); setAdded(false); }}
                        options={monthOpts.map((m) => ({
                          id: String(m.months), title: EN ? m.labelEN : m.label, price: m.price, priceOld: m.priceOld,
                          badge: m.badge || undefined, badgeLabel: m.badge ? badge(m.badge) : undefined,
                        }))} />
                    </div>
                  )}

                  {p && (
                    <div className="mt-4">
                      {gift ? (
                        <InfoList title={EN ? `About the ${name(p)}` : `Sobre el ${name(p)}`}
                          items={[sub(p), EN ? p.descriptionEN : p.description].filter(Boolean)} />
                      ) : (
                        <InfoList title={EN ? "What does the Fortnite Crew include?" : "¿Qué incluye el Club de Fortnite?"}
                          items={[...crewIncludes,
                            <a key="more" href={CREW_URL} target="_blank" rel="noopener noreferrer"
                              className="underline inline-flex items-center gap-1" style={{ color:"var(--primary)" }}>
                              {EN ? "More about the rewards" : "Más información sobre las recompensas"} <ExternalLink size={12} />
                            </a>]} />
                      )}
                    </div>
                  )}
                </Step>
              </div>

              <div className="order-2">
                <Step ref={detailsRef} n={2} title={gift ? (EN ? "Your Epic ID" : "Tu Epic ID") : (EN ? "Your account" : "Tu cuenta")}>
                  {!p && (
                    <p className="text-sm" style={{ color:"var(--text-muted)" }}>
                      {EN ? "First choose a pass or the Crew in step 1: we'll only ask for what's needed."
                          : "Primero elige un pase o el Club en el paso 1: solo te pediremos lo necesario."}
                    </p>
                  )}

                  {gift && (
                    <>
                      <TextField id="epic-id" label={EN ? "Your Epic ID (Epic Games username)" : "Tu Epic ID (nombre de usuario de Epic Games)"}
                        value={epicId} autoComplete="off" placeholder={EN ? "E.g. NinjaPeru123" : "Ej.: NinjaPeru123"}
                        onChange={(v) => { setEpicId(v.slice(0, 40)); setErrors((prev) => ({ ...prev, epicId: false })); setNotice(null); }}
                        error={errors.epicId ? (EN ? "Write your Epic ID" : "Escribe tu Epic ID") : undefined}
                        hint={EN ? "It's the name your friends see in Fortnite. We'll send the friend request to it."
                                 : "Es el nombre que ven tus amigos en Fortnite. A ese nombre te enviamos la solicitud de amistad."} />
                      <GiftNotice viaChat={viaChat} EN={EN} />
                      <div className="mt-4">
                        <InfoList tone="warn" title={EN ? "Important requirements" : "Requisitos importantes"}
                          items={EN ? [
                            "Have “Receive gifts” turned on in Fortnite settings.",
                            "Not have bought this pass before.",
                            "Be in the same or a compatible store region.",
                            "Be friends on Epic Games for at least 48 hours.",
                          ] : [
                            "Tener activada la opción «Recibir regalos» en la configuración de Fortnite.",
                            "No haber comprado este pase antes.",
                            "Estar en la misma región de tienda o una compatible.",
                            "Ser amigos en Epic Games mínimo 48 horas.",
                          ]} />
                      </div>
                    </>
                  )}

                  {type === "club-turquia" && (
                    <>
                      <PlatformChips EN={EN} value={platform} error={errors.platform}
                        onChange={(id) => { setPlatform(id); setErrors((prev) => ({ ...prev, platform: false })); setNotice(null); }} />
                      <AccessNotice viaChat={viaChat} EN={EN} />
                    </>
                  )}

                  {type === "club-xbox" && (
                    <>
                      <InfoList title={EN ? "It's activated with your Xbox account" : "Se activa con tu cuenta de Xbox"}
                        items={EN ? [
                          "An Xbox account linked to your Epic Games account.",
                          "No parental controls on the Xbox account (18+).",
                        ] : [
                          "Una cuenta de Xbox vinculada a tu cuenta de Epic Games.",
                          "Sin controles parentales en la cuenta de Xbox (mayor de 18 años).",
                        ]} />
                      <AccessNotice viaChat={viaChat} EN={EN} account="xbox" />
                    </>
                  )}
                </Step>
              </div>

              <div className="order-4">
                <HowItWorks
                  steps={p && !gift ? (EN ? [
                    { title:"Choose and pay", text:`Pick the Crew, tell us how you sign in and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    viaChat
                      ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
                      : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
                    { title:"Enjoy the Crew", text:"We activate it on your account in 5–10 minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige el Club, dinos con qué inicias sesión y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    viaChat
                      ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
                      : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
                    { title:"Disfrutas del Club", text:"Lo activamos en tu cuenta en 5–10 minutos." },
                  ]) : (EN ? [
                    { title:"Choose and pay", text:`Pick the pass, write your Epic ID and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    { title:"Accept our request", text:"We send you a friend request in Fortnite. Accept it: Epic Games requires 48 h of friendship before gifts." },
                    { title:"Get your gift", text:"We send you the pass as a gift. Accept it when the notification shows up in Fortnite." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige el pase, escribe tu Epic ID y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    { title:"Aceptas la amistad", text:"Te enviamos una solicitud de amistad en Fortnite. Acéptala: Epic Games exige 48 h de amistad para enviar regalos." },
                    { title:"Recibes tu regalo", text:"Te enviamos el pase como regalo. Acéptalo cuando te aparezca la notificación en Fortnite." },
                  ])}
                  faqs={EN ? [
                    { q:"How does the pass arrive?", a:"As a gift inside Fortnite. We don't need your password, only your Epic ID." },
                    { q:"Why 48 hours?", a:"Epic Games only allows gifts between friends of at least 48 hours. If we've been friends for longer, delivery is immediate." },
                    { q:"What do I need for the Crew?", a:"Global: access to your Epic Games account (or the one you sign in with). Through Xbox: an Xbox account linked to Epic Games, with no parental controls (18+)." },
                  ] : [
                    { q:"¿Cómo llega el pase?", a:"Como regalo dentro de Fortnite. No necesitamos tu contraseña, solo tu Epic ID." },
                    { q:"¿Por qué 48 horas?", a:"Epic Games solo permite regalos entre amigos de al menos 48 horas. Si ya somos amigos hace más tiempo, la entrega es inmediata." },
                    { q:"¿Qué necesito para el Club?", a:"Global: acceso a tu cuenta de Epic Games (o a la que usas para entrar). Vía Xbox: una cuenta de Xbox vinculada a Epic Games, sin controles parentales (18+)." },
                  ]}
                />
              </div>

              <div className="order-5 empty:hidden">
                <CustomerReviews EN={EN} />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText} rows={rows}
                price={p ? price : null} priceOld={p ? priceOld : null}
                inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
              />
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={p ? price : null} onBuy={onBuy} />
      <Footer />
    </>
  );
}
