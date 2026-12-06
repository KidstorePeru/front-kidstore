"use client";
// Marvel Rivals con la plantilla de compra (igual que los pavos de Fortnite y Wild Rift): todo en una página.
//   /games/marvel-rivals          → Lattices, nada elegido.
//   /games/marvel-rivals/<slug>   → esa cantidad ya elegida.
// Al elegir, la dirección cambia a la de esa opción sin recargar.
// Se entrega por UID: solo pedimos el UID y el nombre de usuario (nunca el acceso a la cuenta).
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ChevronDown, ShieldCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { LATTICES } from "@/data/marvelrivals";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useBadge } from "@/i18n";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import {
  HowItWorks, MobileBuyBar, NoticeBox, OptionGrid, OrderSummary, PurchaseCrumbs, PurchaseHeader, Step, TextField,
} from "@/components/purchase/PurchaseKit";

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
  const options = vis.filterProducts(LATTICES);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel (o sin productos): a la lista de juegos.
  const hidden = options.length === 0 || !vis.tabVisible("lattices");
  useEffect(() => { if (hidden) router.replace("/games"); }, [hidden, router]);

  const [uid, setUid] = useState("");
  const [nick, setNick] = useState("");
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const optionRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);

  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  useEffect(() => {
    document.title = `${p ? p.name : "Lattices"} — Marvel Rivals — KidStore`;
  }, [p]);
  if (hidden) return null;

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
    if (!uid.trim()) e.uid = true;
    if (!nick.trim()) e.nick = true;
    setErrors(e);
    if (e.option) {
      setNotice(EN ? "Choose an amount in step 1." : "Elige una cantidad en el paso 1.");
      optionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.uid || e.nick) {
      setNotice(EN ? "Enter your UID and username (step 2)." : "Escribe tu UID y tu nombre de usuario (paso 2).");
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
      region: p.region, format: p.format, tabLabel: "Lattices",
      orderData: { user: uid.trim(), gameName: nick.trim() },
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
          <PurchaseHeader
            title={EN ? "Marvel Rivals Lattices top-up" : "Recarga de Lattices de Marvel Rivals"}
            line={EN ? "Only your UID · No password · Delivery in minutes · Any region"
                     : "Solo con tu UID · Sin contraseña · Entrega en minutos · Cualquier región"} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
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

              <div className="order-2">
                <Step ref={detailsRef} n={2} title={EN ? "Your player details" : "Tus datos de jugador"}>
                  <div className="space-y-4">
                    <TextField id="mr-uid" label="UID" value={uid} autoComplete="off"
                      placeholder={EN ? "E.g. 123456789" : "Ej: 123456789"}
                      onChange={(v) => { setUid(v); setErrors((prev) => ({ ...prev, uid: false })); setNotice(null); }}
                      error={errors.uid ? (EN ? "Enter your UID" : "Escribe tu UID") : undefined}
                      hint={EN ? "Check it carefully: Lattices go to this UID." : "Revísalo bien: los Lattices se cargan a este UID."} />
                    <TextField id="mr-nick" label={EN ? "Username" : "Nombre de usuario"} value={nick} autoComplete="off"
                      placeholder={EN ? "Your name in Marvel Rivals" : "Tu nombre en Marvel Rivals"}
                      onChange={(v) => { setNick(v); setErrors((prev) => ({ ...prev, nick: false })); setNotice(null); }}
                      error={errors.nick ? (EN ? "Enter your username" : "Escribe tu nombre de usuario") : undefined} />
                    <UidHelp EN={EN} />
                  </div>
                  <NoticeBox color="#059669" icon={<ShieldCheck size={17} />}
                    title={EN ? "We don't need your password" : "No necesitamos tu contraseña"}>
                    {EN ? "We load the Lattices with your UID only. Never share your password or verification codes."
                        : "Cargamos los Lattices solo con tu UID. Nunca compartas tu contraseña ni códigos de verificación."}
                  </NoticeBox>
                </Step>
              </div>

              <div className="order-4">
                <HowItWorks
                  steps={EN ? [
                    { title:"Choose and pay", text:"Pick the amount, enter your UID and pay with Yape, Plin, bank transfer, PayPal or Binance Pay." },
                    { title:"We load them", text:"We top up your account using your UID. You don't have to share any access." },
                    { title:"Get your Lattices", text:"They arrive in your account within minutes." },
                  ] : [
                    { title:"Eliges y pagas", text:"Elige la cantidad, escribe tu UID y paga con Yape, Plin, transferencia, PayPal o Binance Pay." },
                    { title:"Los cargamos", text:"Recargamos tu cuenta con tu UID. No tienes que darnos ningún acceso." },
                    { title:"Recibes tus Lattices", text:"Llegan a tu cuenta en pocos minutos." },
                  ]}
                  faqs={EN ? [
                    { q:"Which regions does it work for?", a:"Accounts from any region (Global)." },
                    { q:"What if I typed the wrong UID?", a:"Lattices are loaded to the UID you enter, so check it before paying. If you notice a mistake, message us right away." },
                  ] : [
                    { q:"¿Para qué regiones sirve?", a:"Para cuentas de cualquier región (Global)." },
                    { q:"¿Y si escribí mal mi UID?", a:"Los Lattices se cargan al UID que escribas, así que revísalo antes de pagar. Si notas un error, escríbenos de inmediato." },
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
                  { label: EN ? "Delivery" : "Entrega", value: EN ? "By UID, in minutes" : "Por UID, en minutos" },
                ]}
                price={p?.price ?? null} priceOld={p?.priceOld ?? null}
                inCart={!!p && isInCart(p.slug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice}
              />
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={p?.price ?? null} onBuy={onBuy} />
      <Footer />
    </>
  );
}
