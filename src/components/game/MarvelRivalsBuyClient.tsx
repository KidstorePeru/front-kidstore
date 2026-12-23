"use client";
// Marvel Rivals con la plantilla de compra (igual que los pavos de Fortnite y Wild Rift): todo en una página.
//   /games/marvel-rivals          → Lattices, nada elegido.
//   /games/marvel-rivals/<slug>   → esa cantidad ya elegida.
// Al elegir, la dirección cambia a la de esa opción sin recargar.
// Se entrega por UID: solo pedimos el UID (nunca el acceso a la cuenta). Va en el resumen del pedido.
// Con el interruptor "Marvel Rivals" del panel encendido, el pedido pide la captura del pago y se
// sigue por el chat del pedido en la web; apagado, como antes (pago y WhatsApp).
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { LATTICES } from "@/data/marvelrivals";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import { useBadge } from "@/i18n";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import {
  HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, PurchaseCrumbs, PurchaseHeader, Step, TextField,
} from "@/components/purchase/PurchaseKit";
import { PlayerCheck, lookNotice, playerCheckError, regionError, usePlayerCheck } from "@/components/purchase/PlayerCheck";

const SLUG = "marvel-rivals";

/** Pasos para encontrar el UID, con la captura de ayuda. */
function UidHelp({ EN }: { EN: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl overflow-hidden" style={{ border:"1px solid var(--border)" }}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold"
        style={{ background:"var(--bg)", color:"var(--text)" }}>
        {EN ? "Where do I find my UID?" : "¿Dónde encuentro mi UID?"}
        <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} style={{ color:"var(--text-subtle)" }} />
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 space-y-3" style={{ background:"var(--bg)" }}>
          <ol className="space-y-1.5 text-sm list-decimal pl-5" style={{ color:"var(--text-muted)" }}>
            {(EN ? [
              "Sign in to Marvel Rivals.",
              "Tap the Avatar icon in the upper right corner of the main screen.",
              "Your UID is shown on screen: copy it as is.",
            ] : [
              "Inicia sesión en Marvel Rivals.",
              "Toca el ícono de Avatar en la esquina superior derecha de la pantalla principal.",
              "Tu UID aparece en la pantalla: cópialo tal cual.",
            ]).map((s) => <li key={s}>{s}</li>)}
          </ol>
          <div className="rounded-lg overflow-hidden" style={{ border:"1px solid var(--border)" }}>
            <Image src="/marvel-rivals/tu-uid.png" alt={EN ? "Where to find your UID" : "Dónde encontrar tu UID"}
              width={800} height={480} sizes="(max-width: 1024px) 100vw, 640px" className="w-full h-auto" />
          </div>
        </div>
      )}
    </div>
  );
}

export default function MarvelRivalsBuyClient({ slug }: { slug: string | null }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const badge = useBadge();
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(SLUG);
  const { overrides } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.marvelrivals); // pedido con captura + chat en la web
  const options = vis.filterProducts(LATTICES);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel (o sin productos): a la lista de juegos.
  const hidden = options.length === 0 || !vis.tabVisible("lattices");
  useEffect(() => { if (hidden) router.replace("/games"); }, [hidden, router]);

  const [uid, setUid] = useState("");
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const check = usePlayerCheck({ product: p?.slug ?? null, uid });
  const busy = useRef(false); // un solo clic a la vez mientras se comprueba al jugador
  const optionRef = useRef<HTMLElement>(null);
  const uidRef = useRef<HTMLDivElement>(null);

  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  useEffect(() => {
    document.title = `${p ? p.name : "Lattices"} — Marvel Rivals — KidStore`;
  }, [p]);
  if (hidden) return null;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    setErrors((prev) => ({ ...prev, option: false, uid: false })); // el UID se comprueba otra vez
    setNotice(null);
    window.history.replaceState(null, "", `/games/${SLUG}/${next}`);
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.option = true;
    if (!uid.trim()) e.uid = true;
    setErrors(e);
    if (e.option) {
      setNotice(EN ? "Choose an amount in step 1." : "Elige una cantidad en el paso 1.");
      optionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.uid) {
      setNotice(EN ? "Enter your Marvel Rivals UID." : "Escribe tu UID de Marvel Rivals.");
      uidRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      uidRef.current?.querySelector("input")?.focus({ preventScroll: true });
      return false;
    }
    setNotice(null);
    return true;
  }

  /** Datos completos y, si este juego se recarga solo, un UID que existe. */
  async function ready(): Promise<boolean> {
    if (busy.current || !validate()) return false;
    busy.current = true;
    const r = await check.confirm();
    busy.current = false;
    if (r === "ok" || r === "stale") return r === "ok"; // «stale»: cambió los datos o salió de la página mientras se comprobaba
    if (r === "bad" || r === "region") setErrors((prev) => ({ ...prev, uid: true }));
    setNotice(r === "look" ? lookNotice(EN) : r === "region" ? regionError(EN, "UID") : playerCheckError(EN, "UID"));
    uidRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }

  function addToCart(bump = true) {
    if (!p) return;
    addItem({
      slug: p.slug, name: title, img: p.img,
      price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: "Lattices",
      orderData: { user: uid.trim() },
    }, { bump });
  }

  async function onBuy() {
    if (!(await ready()) || !p) return;
    addToCart(false); // ya en el carrito: actualiza sus datos sin sumar otra unidad
    router.push("/checkout");
  }

  async function onAdd() {
    if (!(await ready())) return;
    addToCart();
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  function onWish() {
    if (!p) return;
    toggleWish({
      slug: p.slug, name: title, img: p.img, price: p.price, priceOld: p.priceOld,
      region: p.region, format: p.format, tabLabel: "Lattices", game: "Marvel Rivals", gameSlug: SLUG,
    });
  }

  const chooseText = EN ? "Choose an amount" : "Elige una cantidad";

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>
        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <PurchaseCrumbs EN={EN} game="Marvel Rivals" href={`/games/${SLUG}`} label="Lattices" />
          <PurchaseHeader rating={<ReviewBadge game="marvel-rivals" EN={EN} href="#resenas" />}
            title={EN ? "Marvel Rivals Lattices top-up" : "Recarga de Lattices de Marvel Rivals"}
            line={EN ? "Only your UID · No password · Delivery in minutes · Any region"
                     : "Solo con tu UID · Sin contraseña · Entrega en minutos · Cualquier región"} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → resumen (con el UID) → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step ref={optionRef} n={1} title={EN ? "Choose the amount" : "Elige la cantidad"}>
                  <OptionGrid
                    label={EN ? "Lattices amount" : "Cantidad de Lattices"}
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

              <div className="order-4">
                <HowItWorks
                  steps={EN ? [
                    { title:"Choose and pay", text:`Pick the amount, enter your UID and pay with Yape, Plin, bank transfer, PayPal or Binance Pay${viaChat ? ", then upload the screenshot" : ""}.` },
                    viaChat
                      ? { title:"We load them", text:"We confirm your payment and top up your UID. You follow everything in your order chat, without sharing any access." }
                      : { title:"We load them", text:"We top up your account using your UID. You don't have to share any access." },
                    { title:"Get your Lattices", text:"They arrive in your account within minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:`Elige la cantidad, escribe tu UID y paga con Yape, Plin, transferencia, PayPal o Binance Pay${viaChat ? "; luego subes la captura" : ""}.` },
                    viaChat
                      ? { title:"Los cargamos", text:"Confirmamos tu pago y recargamos tu UID. Todo lo sigues en el chat de tu pedido, sin darnos ningún acceso." }
                      : { title:"Los cargamos", text:"Recargamos tu cuenta con tu UID. No tienes que darnos ningún acceso." },
                    { title:"Recibes tus Lattices", text:"Llegan a tu cuenta en pocos minutos." },
                  ]}
                  faqs={EN ? [
                    { q:"Which regions does it work for?", a:"Accounts from any region (Global)." },
                    { q:"What if I typed the wrong UID?", a:`Lattices are loaded to the UID you enter, so check it before paying. If you notice a mistake, message us right away ${viaChat ? "in your order chat" : "on WhatsApp"}: once loaded to another UID, they can't be recovered.` },
                  ] : [
                    { q:"¿Para qué regiones sirve?", a:"Para cuentas de cualquier región (Global)." },
                    { q:"¿Y si escribí mal mi UID?", a:`Los Lattices se cargan al UID que escribas, así que revísalo antes de pagar. Si notas un error, escríbenos de inmediato ${viaChat ? "por el chat de tu pedido" : "por WhatsApp"}: si ya se cargaron a otro UID, no se pueden recuperar.` },
                  ]}
                />
              </div>

              <div className="order-5 empty:hidden">
                <CustomerReviews EN={EN} game="marvel-rivals" gameName="Marvel Rivals" />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText}
                rows={[
                  { label: EN ? "Region" : "Región", value: "Global" },
                  { label: EN ? "Delivery" : "Entrega", value: EN ? "By UID, in minutes" : "Por UID, en minutos" },
                ]}
                price={p?.price ?? null} priceOld={p?.priceOld ?? null}
                inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice} checking={check.confirming}
                accessSlugs={p ? [p.slug] : options.map((o) => o.slug)}
              >
                <div ref={uidRef} className="space-y-3 scroll-mt-40">
                  <TextField id="mr-uid" label={EN ? "Your Marvel Rivals UID" : "Tu UID de Marvel Rivals"} value={uid} autoComplete="off"
                    placeholder={EN ? "E.g. 123456789" : "Ej: 123456789"}
                    onChange={(v) => { setUid(v); setErrors((prev) => ({ ...prev, uid: false })); setNotice(null); }}
                    error={errors.uid ? (uid.trim() ? (EN ? "Check your UID" : "Revisa tu UID") : EN ? "Enter your UID" : "Escribe tu UID") : undefined}
                    hint={EN ? "Check it carefully: Lattices go to this UID." : "Revísalo bien: los Lattices se cargan a este UID."} />
                  <PlayerCheck check={check} EN={EN} idName="UID" />
                  <UidHelp EN={EN} />
                </div>
              </OrderSummary>
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={p?.price ?? null} onBuy={onBuy} checking={check.confirming} />
      <Footer />
    </>
  );
}
