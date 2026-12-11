"use client";
// Pases y Club de Fortnite: todo en una sola página (misma plantilla que la recarga de pavos).
//   /games/fortnite/pases           → nada elegido (a esta lleva la pestaña "Pases").
//   /games/fortnite/<slug>          → ese pase o Club ya elegido.
// Cada producto se entrega distinto, y el paso 2 pide solo lo necesario:
//   Pases       → regalo dentro de Fortnite: el cliente agrega a uno de nuestros bots (Epic exige
//                 48 h de amistad) y escribe su Epic ID junto al resumen. Sin contraseña.
//   Club Global → no pide nada al comprar. Tras verificar el pago, el cliente elige en el chat: un código
//                 para activarlo él mismo en kidstoreperu.net, o que lo activemos con su cuenta (lib/club.ts).
//   Club Xbox   → meses (1, 3 o 6) y acceso a la cuenta de Xbox vinculada (después de pagar).
// El acceso va por el chat seguro del pedido o por WhatsApp, según el interruptor "Pases y Club".
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Ticket } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { BATTLE_PASSES, CLUB, isOnSale, type FortniteProduct } from "@/data/fortnite";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import {
  getTabs, AccessNotice, BotList, FortniteCrumbs, FortniteHeader, FortniteTabs, GiftNotice, InfoList,
} from "@/components/game/FortnitePurchaseParts";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import {
  HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step, TextField, type PurchaseOption,
} from "@/components/purchase/PurchaseKit";

const SLUG = "fortnite";
const BASE = `/games/${SLUG}/pases`;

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
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.pases); // acceso por el chat del pedido (no WhatsApp)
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
  const [epicId, setEpicId] = useState("");
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const pickRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const epicRef = useRef<HTMLDivElement>(null);

  // Club Xbox: el precio depende de los meses (por defecto, la primera opción).
  const monthOpts = p?.monthOptions ?? [];
  const monthOpt = monthOpts.find((m) => m.months === months) ?? monthOpts[0] ?? null;
  const monthLabel = monthOpt ? (EN ? monthOpt.labelEN : monthOpt.label) : "";
  const price = monthOpt?.price ?? p?.price ?? null;
  const priceOld = monthOpt?.priceOld ?? p?.priceOld ?? null;

  const name = (o: FortniteProduct) => (EN ? o.nameEN || o.name : o.name) ?? "";
  // Solo el nombre; el Club lleva en el nombre cómo se activa (Global / Vía Xbox).
  const optTitle = (o: FortniteProduct) =>
    o.productType === "club-turquia" ? `${name(o)} · Global`
    : o.productType === "club-xbox" ? `${name(o)} · ${EN ? "Via Xbox" : "Vía Xbox"}`
    : name(o);
  const title = !p ? "" : type === "club-xbox" && monthLabel ? `${optTitle(p)} · ${monthLabel}` : optTitle(p);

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
    setErrors(e);
    if (e.pick) {
      setNotice(EN ? "Choose a pass or the Crew in step 1." : "Elige un pase o el Club en el paso 1.");
      pickRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.epicId) {
      setNotice(EN ? "Write your Epic ID." : "Escribe tu Epic ID.");
      epicRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      epicRef.current?.querySelector("input")?.focus({ preventScroll: true });
      return false;
    }
    setNotice(null);
    return true;
  }

  function addToCart(bump = true) {
    if (!p || price == null || priceOld == null) return;
    addItem({
      slug: p.slug, name: title, img: p.img, price, priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel,
      orderData: gift
        ? { gameName: epicId.trim() }
        : { platform: type === "club-xbox" ? "xbox" : undefined, months: monthOpt?.months },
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
    if (!p || price == null || priceOld == null) return;
    toggleWish({
      slug: p.slug, name: title, img: p.img, price, priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: "Fortnite", gameSlug: SLUG,
    });
  }

  const toOption = (o: FortniteProduct): PurchaseOption => {
    const from = o.monthOptions?.[0];
    return {
      id: o.slug, img: o.img, title: optTitle(o),
      price: from?.price ?? o.price, priceOld: from?.priceOld ?? o.priceOld,
      pricePrefix: o.monthOptions && o.monthOptions.length > 1 ? (EN ? "From" : "Desde") : undefined,
      imgFit: o.productType === "battle-pass" ? "contain" : undefined,
      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
    };
  };

  const chooseText = EN ? "Choose a pass" : "Elige un pase";
  const rows = !p ? [] : gift ? [
    { label: EN ? "Delivery" : "Entrega", value: EN ? "Gift in Fortnite" : "Regalo en Fortnite" },
    { label: EN ? "Time" : "Tiempo", value: EN ? "Immediate or up to 48 h" : "Inmediata o hasta 48 h" },
  ] : [
    ...(type === "club-xbox" ? [
      { label: EN ? "Duration" : "Duración", value: monthLabel },
      { label: EN ? "Activation" : "Activación", value: EN ? "Through Xbox" : "Vía Xbox" },
    ] : [
      { label: EN ? "Region" : "Región", value: "Global" },
      { label: EN ? "Activation" : "Activación", value: EN ? "With a code or on your account" : "Con código o en tu cuenta" },
    ]),
    { label: EN ? "Delivery" : "Entrega", value: EN ? "5–10 minutes" : "5–10 minutos" },
  ];

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>
        <FortniteTabs tabs={TABS} active="pases" />

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <FortniteCrumbs EN={EN} label={EN ? "Passes" : "Pases"} />
          <FortniteHeader rating={<ReviewBadge game="fortnite" EN={EN} href="#resenas" />}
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

                </Step>
              </div>

              <div className="order-2">
                <Step ref={detailsRef} n={2} title={gift ? (EN ? "Add one of our bots" : "Agrega uno de nuestros bots")
                  : type === "club-turquia" ? (EN ? "How it's activated" : "Cómo se activa") : (EN ? "Your account" : "Tu cuenta")}>
                  {!p && (
                    <p className="text-sm" style={{ color:"var(--text-muted)" }}>
                      {EN ? "First choose a pass or the Crew in step 1: we'll only ask for what's needed."
                          : "Primero elige un pase o el Club en el paso 1: solo te pediremos lo necesario."}
                    </p>
                  )}

                  {gift && (
                    <>
                      <BotList EN={EN} />
                      <GiftNotice viaChat={viaChat} EN={EN} />
                      <div className="mt-4">
                        <InfoList tone="warn" title={EN ? "Important requirements" : "Requisitos importantes"}
                          items={EN ? [
                            "Have “Receive gifts” turned on in Fortnite settings.",
                            "Not have bought this pass before.",
                            "Be in the same or a compatible store region.",
                            "Have had one of our bots added on Epic Games for at least 48 hours.",
                          ] : [
                            "Tener activada la opción «Recibir regalos» en la configuración de Fortnite.",
                            "No haber comprado este pase antes.",
                            "Estar en la misma región de tienda o una compatible.",
                            "Tenernos agregados en Epic Games mínimo 48 horas.",
                          ]} />
                      </div>
                    </>
                  )}

                  {type === "club-turquia" && <ClubActivation EN={EN} viaChat={viaChat} />}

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
                  steps={type === "club-turquia" ? (EN ? [
                    { title:"Choose and pay", text:`Pick the Crew and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}. We don't ask for your account details.` },
                    { title:"Choose how to activate it", text:`Once we verify your payment, ${viaChat ? "in your order chat" : "on WhatsApp"} you choose: a code to activate it yourself at kidstoreperu.net, or we activate it with your account access.` },
                    { title:"Enjoy the Crew", text:"With the code, you activate it yourself whenever you want; if we do it, it's ready in 5–10 minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige el Club y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}. No te pedimos datos de tu cuenta.` },
                    { title:"Eliges cómo activarlo", text:`Cuando verificamos tu pago, ${viaChat ? "en el chat de tu pedido" : "por WhatsApp"} eliges: un código para activarlo tú mismo en kidstoreperu.net, o que lo activemos nosotros con el acceso a tu cuenta.` },
                    { title:"Disfrutas del Club", text:"Con el código lo activas tú cuando quieras; si lo activamos nosotros, queda listo en 5–10 minutos." },
                  ]) : p && !gift ? (EN ? [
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
                    { title:"Add a bot", text:"Add one of our bots as a friend in Fortnite or the Epic Games app. Epic Games requires 48 h of friendship before gifts." },
                    { title:"Choose and pay", text:`Pick the pass, write your Epic ID and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    { title:"Get your gift", text:"Once the 48 h are up, we send you the pass as a gift. Accept it when the notification shows up in Fortnite." },
                  ] : [
                    { title:"Agregas un bot", text:"Agrega como amigo a uno de nuestros bots desde Fortnite o la app de Epic Games. Epic Games exige 48 h de amistad para enviar regalos." },
                    { title:"Eliges y pagas", text:`Elige el pase, escribe tu Epic ID y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    { title:"Recibes tu regalo", text:"Cumplidas las 48 h, te enviamos el pase como regalo. Acéptalo cuando te aparezca la notificación en Fortnite." },
                  ])}
                  faqs={EN ? [
                    { q:"How does the pass arrive?", a:"As a gift inside Fortnite. We don't need your password: just add one of our bots and give us your Epic ID." },
                    { q:"Why 48 hours?", a:"Epic Games only allows gifts between friends of at least 48 hours, counted from when you add our bot. If you added it longer ago, delivery is immediate." },
                    { q:"What do I need for the Crew?", a:"Global: nothing when you buy it. After we verify your payment you choose: a code to activate it yourself at kidstoreperu.net (without giving us your account), or we activate it with your Epic Games account access. Through Xbox: an Xbox account linked to Epic Games, with no parental controls (18+)." },
                  ] : [
                    { q:"¿Cómo llega el pase?", a:"Como regalo dentro de Fortnite. No necesitamos tu contraseña: solo agregas a uno de nuestros bots y nos das tu Epic ID." },
                    { q:"¿Por qué 48 horas?", a:"Epic Games solo permite regalos entre amigos de al menos 48 horas, contadas desde que agregas a nuestro bot. Si lo agregaste hace más tiempo, la entrega es inmediata." },
                    { q:"¿Qué necesito para el Club?", a:"Global: nada al comprarlo. Cuando verificamos tu pago eliges: un código para activarlo tú mismo en kidstoreperu.net (sin darnos tu cuenta), o que lo activemos nosotros con el acceso a tu cuenta de Epic Games. Vía Xbox: una cuenta de Xbox vinculada a Epic Games, sin controles parentales (18+)." },
                  ]}
                />
              </div>

              <div className="order-5 empty:hidden">
                <CustomerReviews EN={EN} game="fortnite" gameName="Fortnite" />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText} rows={rows}
                price={p ? price : null} priceOld={p ? priceOld : null}
                inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
                accessSlugs={p ? [p.slug] : all.map((o) => o.slug)}
              >
                {gift && (
                  <div ref={epicRef} className="scroll-mt-40">
                    <TextField id="epic-id" label={EN ? "Your Epic ID" : "Tu Epic ID"}
                      value={epicId} autoComplete="off" placeholder={EN ? "E.g. NinjaPeru123" : "Ej.: NinjaPeru123"}
                      onChange={(v) => { setEpicId(v.slice(0, 40)); setErrors((prev) => ({ ...prev, epicId: false })); setNotice(null); }}
                      error={errors.epicId ? (EN ? "Write your Epic ID" : "Escribe tu Epic ID") : undefined}
                      hint={EN ? "Your Epic Games username: we send the gift to it." : "Tu nombre de usuario de Epic Games: a ese nombre te enviamos el regalo."} />
                  </div>
                )}
              </OrderSummary>
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={p ? price : null} onBuy={onBuy} />
      <Footer />
    </>
  );
}

/** Club Global: no pide nada al comprar; tras verificar el pago el cliente elige cómo activarlo. */
function ClubActivation({ EN, viaChat }: { EN: boolean; viaChat: boolean }) {
  const card = (icon: React.ReactNode, color: string, title: string, text: string) => (
    <div className="flex items-start gap-3 rounded-xl p-4"
      style={{ background:`color-mix(in srgb, ${color} 8%, transparent)`, border:`1px solid color-mix(in srgb, ${color} 40%, transparent)` }}>
      <span className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: color, color:"#fff" }}>{icon}</span>
      <div className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
        <p className="font-bold">{title}</p>
        <p style={{ color:"var(--text-muted)" }}>{text}</p>
      </div>
    </div>
  );
  return (
    <div>
      <p className="text-sm leading-relaxed" style={{ color:"var(--text)" }}>
        {EN ? "We don't ask for any account details to buy it. " : "Para comprarlo no te pedimos ningún dato de tu cuenta. "}
        <span style={{ color:"var(--text-muted)" }}>
          {EN ? `Once we verify your payment, ${viaChat ? "in your order chat" : "on WhatsApp"} you choose one of these options:`
              : `Cuando verificamos tu pago, ${viaChat ? "en el chat de tu pedido" : "por WhatsApp"} eliges una de estas opciones:`}
        </span>
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {card(<Ticket size={17} />, "#059669",
          EN ? "You activate it yourself" : "Lo activas tú mismo",
          EN ? "We send you a code and you redeem it at kidstoreperu.net. You don't give us your account."
             : "Te enviamos un código y lo canjeas en kidstoreperu.net. No nos das tu cuenta.")}
        {card(<Lock size={17} />, "#2563EB",
          EN ? "We activate it for you" : "Lo activamos nosotros",
          viaChat
            ? (EN ? "You send us your Epic Games account access with the secure button in the chat (encrypted, deleted when we finish)."
                  : "Nos envías el acceso a tu cuenta de Epic Games con el botón seguro del chat (va cifrado y se borra al terminar).")
            : (EN ? "We access your Epic Games account safely and ask for the verification code if needed."
                  : "Entramos a tu cuenta de Epic Games de forma segura y, si hace falta, te pedimos el código de verificación."))}
      </div>
    </div>
  );
}
