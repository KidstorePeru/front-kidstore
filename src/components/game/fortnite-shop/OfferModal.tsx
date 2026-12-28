/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import { useFortniteExchangeRate } from "@/hooks/useFortniteExchangeRate";
import Price from "./Price";
import Slanted from "./Slanted";
import { BoltIcon, CartIcon, ChatIcon, CheckIcon, ClockIcon, CloseIcon, InfoIcon } from "./Icons";
import { formatCountdown, useNow } from "./hooks";
import type { Offer } from "./model";
import type { ShopText } from "./i18n";
import { whatsappLink } from "@/config/site";
import { useVisibility } from "@/context/VisibilityContext";
import { holdBackStep } from "@/lib/backStep";
import { PROOF_FLOW_KEYS, flowOn } from "@/lib/paymentProof";
import { netUrl } from "@/components/purchase/NetPromo";
import { isBlank, typed } from "@/components/purchase/typed";
import { CheckAgain, GiftBoxed, GiftNotice } from "@/components/purchase/GiftNotice";
import { useGiftChecks } from "@/hooks/useGiftChecks";
import { badName, GIFT_NAMES, lateItem, lateReason, lateTitle, nameProblem, noneSays, type GiftAnswer, type GiftGroup, type GiftPlatform } from "@/lib/giftCheck";
import { Loader2, TriangleAlert } from "lucide-react";
import { shopImage } from "./shopImage";

/** Si el optimizador falla con una foto, se pide la original (la dirección va en ?url=). */
function showOriginal(e: SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget;
  const url = new URL(img.currentSrc || img.src, location.href).searchParams.get("url");
  if (!url || !img.srcset) return;
  img.srcset = "";
  img.src = url;
}

// Detalle de la oferta (imágenes, tipo, rareza, precio, tiempo restante, objetos incluidos,
// estilos) + el flujo de compra de KidStore: usuario de Epic → carrito / comprar ahora (y WhatsApp solo si el
// cobro con captura de la tienda está apagado en el panel: encendido, todo se completa en la web).
// En escritorio el detalle se desplaza y la compra queda fija abajo, siempre a la vista.
// `loading`: aún llega el catálogo completo (qué incluye, estilos…); nombre, precio y compra ya están.
// `removed`: la tienda se actualizó con la ventana abierta y ese objeto ya no viene.
export default function OfferModal({ offer, removed, t, loading, onClose }: { offer: Offer; removed: boolean; t: ShopText; loading: boolean; onClose: () => void }) {
  const [imageIndex, setImageIndex] = useState(0);
  // Los estilos de la API son iconos de 128 px: se previsualizan a su tamaño real, sin estirarlos.
  const [variant, setVariant] = useState<{ name: string; image: string } | null>(null);
  const [epicUser, setEpicUser] = useState("");
  const [epicErr, setEpicErr] = useState(false);
  const [platform, setPlatform] = useState<GiftPlatform>("epic"); // de qué plataforma es ese nombre
  const [checking, setChecking] = useState(false); // pulsó comprar y falta saber si le podemos enviar el regalo
  const [added, setAdded] = useState(false);
  const now = useNow();
  const dialogRef = useRef<HTMLDivElement>(null);
  const buyRef = useRef<HTMLDivElement>(null);
  const [buyInView, setBuyInView] = useState(true);
  const router = useRouter();
  const { addItem, isInCart } = useCart();
  const { overrides } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS.tienda); // pedido con captura + chat en la web
  const { vbucksToSoles, vbucksToPen, currencySymbol, referentialNote } = useFortniteExchangeRate();

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !dialogRef.current) return;
      // El tabulador da la vuelta dentro de la ventana.
      const all = [...dialogRef.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input")].filter((el) => el.getClientRects().length);
      const at = document.activeElement, edge = e.shiftKey ? all[0] : all[all.length - 1];
      if (at === edge || (e.shiftKey && at === dialogRef.current)) {
        e.preventDefault();
        (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    // La barra de desplazamiento se va: su ancho queda como margen para que la página de atrás no se corra (como en Dialog).
    const body = document.body.style;
    body.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
    body.overflow = "hidden";
    const release = holdBackStep(onClose); // «atrás» en el celular vuelve a la tienda
    return () => {
      document.removeEventListener("keydown", onKey);
      body.overflow = body.paddingRight = "";
      release();
      prevFocus?.focus?.();
    };
  }, [onClose]);

  // En celular la compra queda al final de un lote largo: mientras no se ve, una barra abajo lleva a ella.
  useEffect(() => {
    if (!buyRef.current) return undefined;
    const io = new IntersectionObserver(([e]) => setBuyInView(e.isIntersecting), { root: dialogRef.current, rootMargin: "0px 0px -72px 0px" });
    io.observe(buyRef.current);
    return () => io.disconnect();
  }, []);
  function goToBuy() {
    buyRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    document.getElementById("fns-epic-user")?.focus({ preventScroll: true });
  }

  const outMs = offer.outDate ? new Date(offer.outDate).getTime() - now : null;
  const leftMs = outMs !== null && outMs > 0 ? outMs : 0;
  const gone = removed || (now > 0 && outMs !== null && outMs <= 0);
  const leaving = leftMs > 0 && !gone;
  const mainImage = offer.images[imageIndex];
  const isTrack = offer.kind === "jamtrack";
  const inCart = isInCart(offer.id);
  // Regalos automáticos: antes de cobrar se mira si ese jugador existe y si el objeto le llega a tiempo. Apagados, esto no
  // muestra nada y se compra como siempre.
  const EN = t.apiLang === "en";
  const group: GiftGroup = { player: epicUser, platform, offers: [offer.id] };
  const checks = useGiftChecks(inCart || gone || isBlank(epicUser) ? [] : [group], 900);
  const answer = checks.of(group), late = lateItem(answer, offer.id), wrong = badName(answer);
  const latest = useRef(""); // lo que hay escrito ahora: si lo cambia mientras se comprueba, no se agrega el de antes
  useEffect(() => { latest.current = `${epicUser}|${platform}`; return () => { latest.current = ""; }; }, [epicUser, platform]);
  const meta = [offer.typeLabel, offer.rarityLabel].filter(Boolean).join(" · ");
  const sym = currencySymbol();
  const discounted = offer.price.regular > offer.price.final;
  const localPrice = `${sym} ${vbucksToSoles(offer.price.final)}`;
  const localOld = discounted ? `${sym} ${vbucksToSoles(offer.price.regular)}` : null;

  // Misma forma de ítem que usaba la tienda anterior: el checkout, los pedidos y los correos
  // reconocen tabLabel "Tienda" y orderData.user como usuario de Epic Games.
  function putInCart(known: GiftAnswer | null | undefined) {
    addItem({
      slug: offer.id,
      name: offer.title,
      img: offer.images[0],
      price: vbucksToPen(offer.price.final),
      priceOld: vbucksToPen(offer.price.regular),
      region: "Global",
      format: `${offer.price.formattedFinal} V-Bucks`,
      tabLabel: "Tienda",
      orderData: { user: epicUser.trim(), ...((known && !known.offline) || platform !== "epic" ? { platform } : {}) },
      ...(offer.outDate && Number.isFinite(Date.parse(offer.outDate)) ? { expiresAt: Date.parse(offer.outDate) } : {}),
    });
  }

  function validate() {
    if (isBlank(epicUser)) {
      setEpicErr(true);
      document.getElementById("fns-epic-user")?.focus();
      return false;
    }
    return true;
  }

  /** Termina la comprobación y lo agrega. false = no se puede: el motivo queda a la vista. */
  async function tryToAdd(): Promise<boolean> {
    if (checking || !validate()) return false;
    const was = `${epicUser}|${platform}`;
    setChecking(true);
    const [a] = await checks.ensure(7_000); // en la compra se vuelve a mirar antes de pagar
    setChecking(false);
    if (latest.current !== was) return false; // cambió el usuario o cerró la ventana
    if (badName(a)) document.getElementById("fns-epic-user")?.focus();
    if (badName(a) || lateItem(a, offer.id)) return false;
    putInCart(a);
    return true;
  }

  // Un objeto de la tienda solo puede estar una vez en el carrito (se regala de uno en uno).
  async function handleAddCart() {
    if (inCart || !(await tryToAdd())) return;
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  async function handleBuyNow() {
    if (inCart || (await tryToAdd())) router.push("/checkout");
  }

  // La web automática entrega este regalo sola, 24/7 y sin contraseña. En el celular va bajo los botones; en computadora,
  // al final del detalle, para que la compra fija deje ver qué incluye el lote.
  const netLink = (where: string) => (
    <a className={`fns-buy__net ${where}`} href={netUrl("/store", "fortnite-tienda-objeto")} target="_blank" rel="noopener">
      <BoltIcon />
      <span><strong>{t.netTitle}</strong> {t.netText}</span>
    </a>
  );

  const waHref = whatsappLink(t.waMsg(offer.title, offer.typeLabel ?? "", offer.price.formattedFinal, localPrice));

  return (
    <div className="fns-modal" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className={`fns-modal__card${offer.isBundle ? " fns-modal__card--bundle" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fns-modal-title"
        tabIndex={-1}
        ref={dialogRef}
        style={{ "--card-bg": offer.colors.gradient, "--card-text": offer.colors.text } as CSSProperties}
      >
        <button type="button" className="fns-modal__close fns-icon-button" onClick={onClose} aria-label={t.close}>
          <CloseIcon />
        </button>

        {/* ── Imagen ── */}
        <div className={`fns-modal__media${isTrack ? " fns-modal__media--track" : ""}${variant ? " has-style" : ""}`}>
          <div className="fns-modal__glow" aria-hidden="true" />
          <img key={mainImage} className="fns-modal__render" alt={offer.title}
            {...shopImage(mainImage, "(min-width:768px) 560px, 92vw", [640, 828, 1080])} onError={showOriginal} />
          {variant && (
            <div className="fns-modal__style">
              <img src={variant.image} alt={variant.name} width={128} height={128} />
              <span>{t.styleOf(variant.name)}</span>
              <button type="button" className="fns-modal__style-back" onClick={() => setVariant(null)}>
                {t.backToRender}
              </button>
            </div>
          )}
          {offer.images.length > 1 && !variant && (
            <div className="fns-modal__thumbs">
              {offer.images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  className={i === imageIndex ? "is-active" : ""}
                  onClick={() => setImageIndex(i)}
                  aria-label={`${i + 1} / ${offer.images.length}`}
                  aria-pressed={i === imageIndex}
                >
                  <img {...shopImage(src, "56px", [64, 128, 256])} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Detalle (se desplaza) + compra (fija abajo) ── */}
        <div className="fns-modal__info">
          <div className="fns-modal__body">
            <header className="fns-modal__head">
              {meta && <div className="fns-modal__meta">{meta}</div>}
              {offer.subtitle && <div className="fns-modal__subtitle">{offer.subtitle}</div>}
              <h2 id="fns-modal-title" className="fns-modal__title">
                <Slanted text={offer.title} />
              </h2>
              <div className="fns-modal__pricing">
                <Price price={offer.price} t={t} className="fns-modal__price" />
                {offer.pill && (
                  <div
                    className={`fns-card__pill fns-modal__pill${offer.pill.tone === "yellow" ? " fns-card__pill--yellow" : ""}`}
                  >
                    <span>{offer.pill.text}</span>
                  </div>
                )}
              </div>
              {(leaving || gone || offer.setText) && (
                <div className="fns-modal__chips">
                  {gone && <span className="fns-chip is-urgent"><ClockIcon size={14} />{t.gone}</span>}
                  {leaving && (
                    <span className={`fns-chip${leftMs < 86_400_000 ? " is-urgent" : ""}`}>
                      <ClockIcon size={14} />
                      {t.leavesIn} {formatCountdown(leftMs, t.days)}
                    </span>
                  )}
                  {offer.setText && <span className="fns-chip fns-chip--muted">{offer.setText}</span>}
                </div>
              )}
            </header>

            {offer.description && <p className="fns-modal__desc">{offer.description}</p>}
            {offer.offerTag && <p className="fns-modal__tag">{offer.offerTag}</p>}

            {offer.track && (
              <dl className="fns-modal__track">
                {offer.track.album && (
                  <div>
                    <dt>{t.album}</dt>
                    <dd>{offer.track.album}</dd>
                  </div>
                )}
                {offer.track.year && (
                  <div>
                    <dt>{t.year}</dt>
                    <dd>{offer.track.year}</dd>
                  </div>
                )}
                {offer.track.bpm && (
                  <div>
                    <dt>BPM</dt>
                    <dd>{offer.track.bpm}</dd>
                  </div>
                )}
                {offer.track.duration && (
                  <div>
                    <dt>{t.length}</dt>
                    <dd>
                      {Math.floor(offer.track.duration / 60)}:{String(offer.track.duration % 60).padStart(2, "0")}
                    </dd>
                  </div>
                )}
              </dl>
            )}

            {offer.isBundle && (
              <div className="fns-modal__gift">
                <InfoIcon size={16} />
                <p>
                  <strong>{t.ownedTitle}</strong> {t.ownedText}
                </p>
              </div>
            )}

            {loading && <p className="fns-modal__desc" role="status">{t.loadingDetails}</p>}

            {offer.included.length > 1 && (
              <section className="fns-modal__block">
                <h3>
                  {t.includes} · {t.items(offer.included.length)}
                </h3>
                <ul className="fns-modal__items">
                  {offer.included.map((item, i) => (
                    <li key={`${item.id}-${i}`}>
                      <span className="fns-modal__item-img">
                        {item.image && <img {...shopImage(item.image, "48px", [64, 128, 256])} alt="" loading="lazy" />}
                      </span>
                      <div>
                        <strong>{item.name}</strong>
                        <span>{item.type}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {offer.variants.length > 0 && (
              <section className="fns-modal__block">
                <h3>{t.selectableStyles}</h3>
                <div className="fns-modal__variants">
                  {offer.variants.map((v, i) => (
                    <button
                      key={`${v.image}-${i}`}
                      type="button"
                      title={v.name}
                      aria-pressed={variant?.image === v.image}
                      className={variant?.image === v.image ? "is-active" : ""}
                      onClick={() => setVariant((cur) => (cur?.image === v.image ? null : v))}
                    >
                      <img src={v.image} alt={v.name} loading="lazy" width={64} height={64} />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {!gone && netLink("fns-buy__net--detail")}
          </div>

          {/* ── Compra KidStore ── */}
          <div className="fns-buy" ref={buyRef}>
            <div className="fns-buy__head">
              <div className="fns-buy__intro">
                <div className="fns-buy__title">{t.buyTitle}</div>
                <div className="fns-buy__ref">{referentialNote}</div>
              </div>
              <div className="fns-buy__price">
                {localOld && <s>{localOld}</s>}
                <strong>{localPrice}</strong>
              </div>
            </div>

            {gone ? (
              <p className="fns-buy__note is-gone" role="status">
                <InfoIcon />
                {t.goneText}
              </p>
            ) : inCart ? (
              <p className="fns-buy__note">
                <CheckIcon />
                {t.oneAtATime}
              </p>
            ) : (
              <div className="fns-buy__field">
                <label className="fns-buy__label" htmlFor="fns-epic-user">
                  {t.epicUser} <em>*</em>
                </label>
                <input
                  id="fns-epic-user"
                  className={`fns-buy__input${epicErr || wrong ? " is-error" : ""}`}
                  type="text"
                  value={epicUser}
                  placeholder={t.epicPlaceholder}
                  autoComplete="off"
                  maxLength={40}
                  aria-invalid={epicErr || wrong}
                  aria-describedby="fns-epic-help"
                  onChange={(e) => {
                    setEpicUser(typed(e.target.value));
                    setEpicErr(false);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && void handleBuyNow()}
                />
                <p id="fns-epic-help" role={epicErr ? "alert" : undefined} className={`fns-buy__help${epicErr ? " is-error" : ""}`}>
                  {epicErr ? t.epicRequired : t.epicHelp}
                </p>
                {(wrong || platform !== "epic") && (
                  <div className="fns-buy__chips" role="group" aria-label={t.platformOf}>
                    {GIFT_NAMES.map((p) => (
                      <button key={p.id} type="button" aria-pressed={platform === p.id} onClick={() => setPlatform(p.id)}>{p.label}</button>
                    ))}
                  </div>
                )}
                <div className="fns-buy__check @container" data-theme="dark" aria-live="polite">
                  {!answer ? (checking && <GiftBoxed tone="gray" Icon={Loader2} spin>{t.checkingPlayer}</GiftBoxed>)
                    : answer.offline ? null
                    : wrong ? <GiftBoxed tone="danger" Icon={TriangleAlert}>{nameProblem(answer, epicUser, platform, EN)}</GiftBoxed>
                    : late ? <GiftBoxed tone="danger" Icon={TriangleAlert}><p><strong>{noneSays(answer, group.offers, EN) || lateTitle(late, EN)}</strong> {!(["gone", "off"].includes(late.reason ?? "") && noneSays(answer, group.offers, EN)) && lateReason(late, EN)}</p>
                      {late.reason === "off" && <CheckAgain answer={answer} EN={EN} busy={checks.busy(group)} onRefresh={() => checks.refresh(group)} label={EN ? "I've turned it on, check now" : "Ya la activé, comprobar"} />}</GiftBoxed>
                    : <GiftNotice answer={answer} EN={EN} busy={checks.busy(group)} onRefresh={() => checks.refresh(group)} />}
                </div>
              </div>
            )}

            {gone ? (
              <button type="button" className="fns-buy__btn fns-buy__btn--cart" onClick={onClose}>{t.backToShop}</button>
            ) : <div className="fns-buy__actions">
              <button
                type="button"
                className={`fns-buy__btn fns-buy__btn--cart${added || inCart ? " is-added" : ""}`}
                onClick={() => void handleAddCart()}
                disabled={(inCart && !added) || checking}
              >
                {added || inCart ? <CheckIcon /> : <CartIcon />}
                {checking ? t.checkingPlayer : added ? t.added : inCart ? t.inCart : t.addToCart}
              </button>
              <div className="fns-buy__row">
                <button type="button" className="fns-buy__btn fns-buy__btn--now" onClick={() => void handleBuyNow()} disabled={checking}>
                  <BoltIcon />
                  {t.buyNow}
                </button>
                {!viaChat && (
                  <a className="fns-buy__btn fns-buy__btn--wa" href={waHref} target="_blank" rel="noopener noreferrer">
                    <ChatIcon />
                    {t.whatsapp}
                  </a>
                )}
              </div>
              {netLink("fns-buy__net--buy")}
            </div>}
          </div>
        </div>

        {!buyInView && !gone && (
          <div className="fns-buybar">
            <span className="fns-buybar__price">{localOld && <s>{localOld}</s>}<strong>{localPrice}</strong></span>
            <button type="button" className="fns-buy__btn fns-buy__btn--now" onClick={inCart ? () => void handleBuyNow() : goToBuy}>
              <BoltIcon />
              {t.buyNow}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
