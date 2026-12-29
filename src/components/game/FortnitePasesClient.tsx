"use client";
// Pases y Club de Fortnite: todo en una sola página (misma plantilla que la recarga de pavos).
//   /games/fortnite/pases           → nada elegido (a esta lleva la pestaña "Pases").
//   /games/fortnite/<slug>          → ese pase o Club ya elegido.
// Cada producto se entrega distinto, y el paso 2 pide solo lo necesario:
//   Pases       → regalo dentro de Fortnite: el cliente agrega a uno de nuestros bots (Epic exige
//                 48 h de amistad) y escribe su Epic ID. Sin contraseña.
//   Club Global → no pide nada al comprar. Tras verificar el pago, el cliente elige en el chat: un código
//                 para activarlo él mismo en kidstoreperu.net, o que lo activemos con su cuenta (lib/club.ts).
//   Club Xbox   → meses (1, 3 o 6) y acceso a la cuenta de Xbox vinculada (después de pagar).
// El acceso va por el chat seguro del pedido o por WhatsApp, según el interruptor "Pases y Club".
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Ticket } from "lucide-react";
import { BATTLE_PASSES, CLUB, isOnSale, urlSlug, type FortniteProduct } from "@/data/fortnite";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import {
  FORTNITE, getTabs, AccessNotice, BotList, GiftNotice, InfoList,
} from "@/components/game/FortnitePurchaseParts";
import { yapeFaq } from "./faqs/types";
import NetPromo from "@/components/purchase/NetPromo";
import PurchasePage, { Unavailable } from "@/components/purchase/PurchasePage";
import {
  HowItWorks, MobileBuyBar, NoticeBox, OptionGrid, OrderSummary, Step, StepError, goTo, TextField,
  type BuyState, type ImgFit, type PurchaseOption,
} from "@/components/purchase/PurchaseKit";
import { isBlank } from "@/components/purchase/typed";
import { useKeptChoice } from "@/components/purchase/useKeptChoice";

const SLUG = "fortnite";
const BASE = `/games/${SLUG}/pases`;

const PASES = [...BATTLE_PASSES, ...CLUB];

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
  useKeptChoice(`${SLUG}/pases`, {
    items: PASES, select: setSelected, data: { months, epicId },
    restore: (d) => { setMonths(d.months); setEpicId(d.epicId); },
    fill: (d) => { setMonths(d.months ?? null); setEpicId(d.gameName ?? ""); },
  });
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
  if (hidden) return <Unavailable game={FORTNITE} others={TABS.filter((t) => t.id !== "pases")} />;

  const state: BuyState = !p ? "choose" : gift && isBlank(epicId) ? "data" : "ready";

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors({});
    setNotice(null);
    window.history.replaceState(null, "", `/games/${SLUG}/${urlSlug(next)}`);
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.pick = true;
    else if (gift && isBlank(epicId)) e.epicId = true;
    setErrors(e);
    if (e.pick) {
      setNotice(EN ? "Choose a pass or the Crew in step 1." : "Elige un pase o el Club en el paso 1.");
      goTo(pickRef.current, "start");
      return false;
    }
    if (e.epicId) {
      setNotice(EN ? "Write your Epic ID." : "Escribe tu Epic ID.");
      goTo(epicRef.current, "center");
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

  const fit = (o: FortniteProduct): ImgFit => (o.productType === "battle-pass" ? "cover" : "cover-top");
  const toOption = (o: FortniteProduct): PurchaseOption => {
    const from = o.monthOptions?.[0];
    return {
      id: o.slug, img: o.img, title: optTitle(o),
      price: from?.price ?? o.price, priceOld: from?.priceOld ?? o.priceOld,
      pricePrefix: o.monthOptions && o.monthOptions.length > 1 ? (EN ? "From" : "Desde") : undefined,
      imgFit: fit(o),
      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
    };
  };

  const chooseText = EN ? "Choose a pass" : "Elige un pase";
  const rows = !p ? [] : gift ? [
    { label: EN ? "Delivery" : "Entrega", value: EN ? "Gift in Fortnite" : "Regalo en Fortnite" },
    { label: EN ? "Time" : "Tiempo", value: EN ? "Once we confirm your payment (needs 48 h as friends)" : "Al confirmar tu pago (con 48 h de amistad)" },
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

  // El código es solo del Club Global; vía Xbox siempre se activa en su cuenta. Ninguno necesita bot ni esperar.
  const byCode = EN ? `as soon as we verify your payment. If you want the code, we send it ${viaChat ? "in your order chat" : "on WhatsApp"}; if we activate it, it's ready in 5–10 minutes.`
    : `apenas verificamos tu pago. Si quieres el código, te lo enviamos ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"}; si lo activamos nosotros, queda listo en 5–10 minutos.`;
  const byXbox = EN ? "5–10 minutes after we verify your payment and get your Xbox account access." : "5–10 minutos después de verificar tu pago y recibir el acceso a tu cuenta de Xbox.";
  const withXbox = club.some((o) => o.productType === "club-xbox"); // apagado en el panel: ni se nombra
  const clubTime = (type === "club-xbox" ? byXbox : type === "club-turquia" || !withXbox ? byCode[0].toUpperCase() + byCode.slice(1) : `Global: ${byCode} ${EN ? "Through Xbox" : "Vía Xbox"}: ${byXbox}`)
    + (EN ? " You don't have to add any bot." : " No tienes que agregar a ningún bot.");

  return (
    <PurchasePage
      game={FORTNITE} section={EN ? "Passes" : "Pases"} tabs={TABS} activeTab="pases"
      title={EN ? "Fortnite passes and Crew" : "Pases y Club de Fortnite"}
      facts={[
        { icon: "gift", text: EN ? "Passes arrive as an in-game gift" : "Los pases llegan como regalo en el juego" },
        { icon: "user", text: EN ? "The Crew is activated on your account" : "El Club se activa en tu cuenta" },
        { icon: "pay", text: EN ? "Secure payment" : "Pago seguro" },
      ]}
      steps={<>
        <Step ref={pickRef} n={1} title={EN ? "Choose what you want" : "Elige qué quieres"} done={!!p}>
          <div className="space-y-5">
            {passes.length > 0 && (
              <div>
                {club.length > 0 && <p className="mb-2 text-sm font-bold text-ink">
                  {EN ? "Passes" : "Pases"}
                  <span className="font-normal text-subtle"> · {EN ? "sent as a gift" : "se envían como regalo"}</span>
                </p>}
                <OptionGrid label={EN ? "Passes" : "Pases"} selected={p?.slug ?? null} onSelect={choose}
                  options={passes.map(toOption)} />
              </div>
            )}
            {club.length > 0 && (
              <div>
                {passes.length > 0 && <p className="mb-2 text-sm font-bold text-ink">
                  {EN ? "Fortnite Crew" : "Club de Fortnite"}
                  <span className="font-normal text-subtle"> · {EN ? "monthly subscription" : "suscripción mensual"}</span>
                </p>}
                <OptionGrid label={EN ? "Fortnite Crew" : "Club de Fortnite"} selected={p?.slug ?? null} onSelect={choose}
                  options={club.map(toOption)} />
              </div>
            )}
            {errors.pick && <StepError>{EN ? "Choose one option" : "Elige una opción"}</StepError>}
            {type === "club-xbox" && monthOpts.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-bold text-ink">{EN ? "How many months?" : "¿Cuántos meses?"}</p>
                <OptionGrid label={EN ? "Subscription duration" : "Duración de la suscripción"}
                  selected={monthOpt ? String(monthOpt.months) : null}
                  onSelect={(id) => { setMonths(Number(id)); setAdded(false); }}
                  options={monthOpts.map((m) => ({
                    id: String(m.months), title: EN ? m.labelEN : m.label, price: m.price, priceOld: m.priceOld,
                    badge: m.badge || undefined, badgeLabel: m.badge ? badge(m.badge) : undefined,
                  }))} />
              </div>
            )}
          </div>
        </Step>

        <Step ref={detailsRef} n={2} done={!!p && state === "ready"} title={type === "club-turquia" ? (EN ? "How it's activated" : "Cómo se activa") : (EN ? "Your details" : "Tus datos")}>
          {!p && (
            <p className="text-sm leading-relaxed text-muted">
              {EN ? "First choose a pass or the Crew in step 1: we'll only ask for what's needed."
                  : "Primero elige un pase o el Club en el paso 1: solo te pediremos lo necesario."}
            </p>
          )}

          {gift && (
            <div className="space-y-4">
              <div ref={epicRef} className="max-w-xl scroll-mt-40">
                <TextField id="epic-id" label={EN ? "Your Epic ID" : "Tu Epic ID"}
                  value={epicId} autoComplete="off" placeholder={EN ? "E.g. NinjaPeru123" : "Ej.: NinjaPeru123"}
                  onChange={(v) => { setEpicId(v.slice(0, 40)); setErrors((prev) => ({ ...prev, epicId: false })); setNotice(null); }}
                  error={errors.epicId ? (EN ? "Write your Epic ID" : "Escribe tu Epic ID") : undefined}
                  hint={EN ? "Your Epic Games username: we send the gift to it." : "Tu nombre de usuario de Epic Games: a ese nombre te enviamos el regalo."} />
              </div>
              <BotList EN={EN} />
              <GiftNotice viaChat={viaChat} EN={EN} />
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
          )}

          {type === "club-turquia" && <ClubActivation EN={EN} viaChat={viaChat} />}

          {type === "club-xbox" && (
            <div className="space-y-4">
              <InfoList title={EN ? "It's activated with your Xbox account" : "Se activa con tu cuenta de Xbox"}
                items={EN ? [
                  "An Xbox account linked to your Epic Games account.",
                  "No parental controls on the Xbox account (18+).",
                ] : [
                  "Una cuenta de Xbox vinculada a tu cuenta de Epic Games.",
                  "Sin controles parentales en la cuenta de Xbox (mayor de 18 años).",
                ]} />
              <AccessNotice viaChat={viaChat} EN={EN} account="xbox" />
            </div>
          )}
        </Step>
      </>}
      how={<HowItWorks
          steps={type === "club-turquia" ? (EN ? [
            { title:"Choose and pay", text:`Pick the Crew and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}. We don't ask for your account details.` },
            { title:"Choose how to activate it", text:`Once we verify your payment, ${viaChat ? "in your order chat" : "on WhatsApp"} you choose: a code to activate it yourself at kidstoreperu.net, or we activate it with your account access.` },
            { title:"Enjoy the Crew", text:"With the code, you activate it yourself whenever you want; if we do it, it's ready in 5–10 minutes." },
          ] : [
            { title:"Eliges y pagas", text:`Elige el Club y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}. No te pedimos datos de tu cuenta.` },
            { title:"Eliges cómo activarlo", text:`Cuando verificamos tu pago, ${viaChat ? "en el chat de tu pedido" : "por WhatsApp"} eliges: un código para activarlo tú mismo en kidstoreperu.net, o que lo activemos nosotros con el acceso a tu cuenta.` },
            { title:"Disfrutas del Club", text:"Con el código lo activas tú cuando quieras; si lo activamos nosotros, queda listo en 5–10 minutos." },
          ]) : p && !gift ? (EN ? [
            { title:"Choose and pay", text:`Pick the Crew and how many months, and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
            viaChat
              ? { title:"Send us the access", text:"Upload your payment screenshot and, in your order chat, send us your account access with the secure button." }
              : { title:"We message you", text:"We contact you on WhatsApp to access your account safely and ask for the verification code if needed." },
            { title:"Enjoy the Crew", text:"We activate it on your account in 5–10 minutes." },
          ] : [
            { title:"Eliges y pagas", text:`Elige el Club y los meses, y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
            viaChat
              ? { title:"Nos envías el acceso", text:"Subes la captura del pago y, en el chat de tu pedido, nos envías el acceso a tu cuenta con el botón seguro." }
              : { title:"Te escribimos", text:"Te contactamos por WhatsApp para entrar a tu cuenta de forma segura y, si hace falta, te pedimos el código de verificación." },
            { title:"Disfrutas del Club", text:"Lo activamos en tu cuenta en 5–10 minutos." },
          ]) : !p ? (EN ? [
            { title:"Choose and pay", text:`Pick a pass or the Crew and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
            { title:"Passes: sent as a gift", text:"Add several of our bots as friends and, once the 48 h Epic Games requires are up, we send you the pass in Fortnite." },
            { title:"Crew: active in minutes", text:"With a code or on your account. You don't need to add any bot or wait 48 h." },
          ] : [
            { title:"Eliges y pagas", text:`Elige un pase o el Club y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
            { title:"Pases: llegan como regalo", text:"Agregas como amigos a varios de nuestros bots y, cumplidas las 48 h que exige Epic Games, te enviamos el pase en Fortnite." },
            { title:"Club: se activa en minutos", text:"Con un código o en tu cuenta. No necesitas agregar bots ni esperar 48 h." },
          ]) : (EN ? [
            { title:"Add our bots", text:"Add several of our bots as friends in Fortnite or the Epic Games app. Epic Games requires 48 h of friendship before gifts." },
            { title:"Choose and pay", text:`Pick the pass, write your Epic ID and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
            { title:"Get your gift", text:"Once the 48 h are up, we send you the pass as a gift. Accept it when the notification shows up in Fortnite." },
          ] : [
            { title:"Agregas nuestros bots", text:"Agrega como amigos a varios de nuestros bots desde Fortnite o la app de Epic Games. Epic Games exige 48 h de amistad para enviar regalos." },
            { title:"Eliges y pagas", text:`Elige el pase, escribe tu Epic ID y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
            { title:"Recibes tu regalo", text:"Cumplidas las 48 h, te enviamos el pase como regalo. Acéptalo cuando te aparezca la notificación en Fortnite." },
          ])}
          // Las dos primeras son de los pases y las otras, del Club: con algo elegido se ven solo las suyas. La de Yape sale siempre.
          faqs={(EN ? [
            { q:"How does the pass arrive?", a:"As a gift inside Fortnite. We don't need your password: just add our bots and give us your Epic ID." },
            { q:"Why 48 hours?", a:"Epic Games only allows gifts between friends of at least 48 hours, counted from when you add our bot. If you added it longer ago, we send the gift as soon as we confirm your payment." },
            { q:"What do I need for the Crew?", a:`${withXbox ? "Global: nothing" : "Nothing"} when you buy it. After we verify your payment you choose: a code to activate it yourself at kidstoreperu.net (without giving us your account), or we activate it with your Epic Games account access.${withXbox ? " Through Xbox: an Xbox account linked to Epic Games, with no parental controls (18+)." : ""}` },
            { q:"How long does the Crew take?", a:clubTime },
          ] : [
            { q:"¿Cómo llega el pase?", a:"Como regalo dentro de Fortnite. No necesitamos tu contraseña: solo agregas a nuestros bots y nos das tu Epic ID." },
            { q:"¿Por qué 48 horas?", a:"Epic Games solo permite regalos entre amigos de al menos 48 horas, contadas desde que agregas a nuestro bot. Si lo agregaste hace más tiempo, te enviamos el regalo apenas confirmemos tu pago." },
            { q:"¿Qué necesito para el Club?", a:`${withXbox ? "Global: nada" : "Nada"} al comprarlo. Cuando verificamos tu pago eliges: un código para activarlo tú mismo en kidstoreperu.net (sin darnos tu cuenta), o que lo activemos nosotros con el acceso a tu cuenta de Epic Games.${withXbox ? " Vía Xbox: una cuenta de Xbox vinculada a Epic Games, sin controles parentales (18+)." : ""}` },
            { q:"¿Cuánto demora el Club?", a:clubTime },
          ]).filter((_, i) => !p || (i < 2) === gift).concat(yapeFaq(EN))}
        />}
      summary={
        <OrderSummary
          img={p?.img} imgFit={p ? fit(p) : undefined} title={p ? title : chooseText} rows={rows} state={state}
          price={p ? price : null} priceOld={p ? priceOld : null}
          inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
          onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
          accessSlugs={p ? [p.slug] : all.map((o) => o.slug)}
        />
      }
      below={(!p || !gift) && <NetPromo variant="card" club path="/club" campaign="fortnite-club-ficha" />}
      bar={<MobileBuyBar title={p ? title : chooseText} price={p ? price : null} state={state} onBuy={onBuy} />}
    />
  );
}

/** Club Global: no pide nada al comprar; tras verificar el pago el cliente elige cómo activarlo. */
function ClubActivation({ EN, viaChat }: { EN: boolean; viaChat: boolean }) {
  return (
    <div>
      <p className="text-sm leading-relaxed text-ink">
        {EN ? "We don't ask for any account details to buy it. " : "Para comprarlo no te pedimos ningún dato de tu cuenta. "}
        <span className="text-muted">
          {EN ? `Once we verify your payment, ${viaChat ? "in your order chat" : "on WhatsApp"} you choose one of these options:`
              : `Cuando verificamos tu pago, ${viaChat ? "en el chat de tu pedido" : "por WhatsApp"} eliges una de estas opciones:`}
        </span>
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NoticeBox tone="ok" icon={<Ticket size={19} />} title={EN ? "You activate it yourself" : "Lo activas tú mismo"}>
          {EN ? "We send you a code and you redeem it at kidstoreperu.net. You don't give us your account."
              : "Te enviamos un código y lo canjeas en kidstoreperu.net. No nos das tu cuenta."}
        </NoticeBox>
        <NoticeBox tone="info" icon={<Lock size={19} />} title={EN ? "We activate it for you" : "Lo activamos nosotros"}>
          {viaChat
            ? (EN ? "In the chat you choose how you sign in (Epic Games, Xbox, PlayStation, Google…) and send us your email and password with the secure button (encrypted, deleted when we finish)."
                  : "En el chat eliges con qué inicias sesión (Epic Games, Xbox, PlayStation, Google…) y nos envías tu correo y contraseña con el botón seguro (va cifrado y se borra al terminar).")
            : (EN ? "We access your Epic Games account safely and ask for the verification code if needed."
                  : "Entramos a tu cuenta de Epic Games de forma segura y, si hace falta, te pedimos el código de verificación.")}
        </NoticeBox>
      </div>
    </div>
  );
}
