"use client";
// Página de compra de un juego con la plantilla (igual que los pavos de Fortnite, Wild Rift y Pokémon GO):
// todo en una página. Cada juego se describe en gameBuyConfigs.tsx (pestañas, qué se le pregunta al
// cliente, avisos y textos); aquí está lo común.
//   /games/<juego>            → primera pestaña, nada elegido.
//   /games/<juego>/<pestaña>  → esa pestaña, nada elegido.
//   /games/<juego>/<slug>     → esa opción ya elegida, en su pestaña.
// Al elegir, la dirección cambia a la de esa opción sin recargar.
// El acceso a la cuenta (si hace falta) se pide DESPUÉS de pagar: con el interruptor del juego encendido
// en el panel, por el botón seguro del chat del pedido (cifrado, se borra al terminar); apagado, por WhatsApp.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { lineKey, maxQuantity, useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useVisibility } from "@/context/VisibilityContext";
import { PROOF_FLOW_KEYS, cleanZone, flowOn } from "@/lib/paymentProof";
import { useBadge } from "@/i18n";
import CustomerReviews from "@/components/reviews/CustomerReviews";
import ReviewBadge from "@/components/reviews/ReviewBadge";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import {
  AccessNotice, AllAmounts, ChoiceChips, HowItWorks, MobileBuyBar, OptionGrid, OrderSummary,
  PurchaseCrumbs, PurchaseHeader, PurchaseTabs, Step, TextField,
} from "@/components/purchase/PurchaseKit";
import { PlayerCheck, lookNotice, playerCheckError, regionError, usePlayerCheck } from "@/components/purchase/PlayerCheck";
import { GAME_DEFS, type BuyGameId, type GameDef, type Sel, groupHref } from "./gameBuyConfigs";

export default function GameBuyClient({ game, group, slug }: { game: BuyGameId; group: string; slug: string | null }) {
  const def: GameDef = GAME_DEFS[game];
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const L = (t: readonly [string, string]) => (EN ? t[1] : t[0]);
  const badge = useBadge();
  const router = useRouter();
  const { items: inCartNow, addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(def.slug);
  const { overrides, ready: settled } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS[def.flow]); // pedido con captura + chat en la web
  const TABS = vis.filterTabs(def.groups.map((g) => ({ id: g.id, label: L(g.tab) })))
    .map((t) => ({ ...t, href: groupHref(def, t.id) }));
  const g = def.groups.find((x) => x.id === group) ?? def.groups[0];
  const options = vis.filterProducts(g.items);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel (o sin productos): a otra pestaña, o a la lista de juegos.
  const hidden = options.length === 0 || !vis.tabVisible(g.id);
  const fallback = TABS.find((t) => t.id !== g.id)?.href ?? "/games";
  // Hasta saber lo que dice el panel no se salta: puede estar visible ahí y oculta solo en el código.
  useEffect(() => { if (hidden && settled) router.replace(fallback); }, [hidden, settled, fallback, router]);

  // Quien llega desde el enlace viejo (?tab=…) ve la dirección limpia.
  useEffect(() => {
    if (window.location.search.includes("tab=")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const [sel, setSel] = useState<Sel>(def.defaults ?? {});
  // Un valor por campo: lo escrito para "cuenta" (nombre) no pasa al UID al cambiar de método.
  const [fields, setFields] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [confirmed, setConfirmed] = useState(false); // casilla de requisitos (si el producto la tiene)
  const optionRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLLabelElement>(null);

  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  useEffect(() => {
    document.title = `${p ? p.name : g.section[0]} — ${def.name} — KidStore`;
  }, [p, g, def.name]);

  const tabs = TABS.map((t) => t.id);
  const plan = def.plan({ group: g.id, item: p, sel, EN, viaChat, tabs });
  const field = plan.field ? fields[plan.field.key] ?? "" : "";
  const cartSlug = p ? def.cart?.(p, sel, EN).slug ?? p.slug : null;
  const chipLabel = (key: string) => {
    const c = plan.chips.find((x) => x.key === key);
    const o = c?.options.find((x) => x.id === sel[key]);
    return o ? (typeof o.label === "string" ? o.label : o.label[0]) : undefined;
  };
  // Mobile Legends: el Zone ID va en `server`, solo cuando ya está bien escrito.
  const zone = fields.zone ?? "";
  const server = plan.zone ? cleanZone(zone) ?? undefined : plan.chips.some((c) => c.key === "server") ? chipLabel("server") : plan.server;
  // Compras por ID (o usuario, o Gamepass): se busca cuando ya está todo elegido, en los juegos que se recargan solos.
  const kind = plan.field?.check !== undefined ? plan.field.check : plan.field?.key === "uid" ? "id" : null;
  const byId = kind !== null;
  const needsServer = !!plan.zone || plan.chips.some((c) => c.key === "server");
  const place = plan.zone ? "zone" : needsServer ? "server" : undefined;
  const idName = kind === "roblox" ? (EN ? "username" : "usuario") : kind === "pass" ? "Gamepass"
    : def.idName ? L(def.idName) : "UID";
  const check = usePlayerCheck({ product: byId && (!needsServer || server) ? cartSlug : null, uid: byId ? field : "", server, min: kind === "roblox" ? 3 : 5, person: kind !== "pass" });
  const busy = useRef(false); // un solo clic a la vez mientras se comprueba al jugador
  if (hidden) return null;

  const priceOf = (o: typeof options[number]) => def.price?.(o, sel) ?? { price: o.price, priceOld: o.priceOld };
  const chooseText = L(g.choose);
  // Con muchas cantidades, solo las principales van en tarjetas; todas, en la lista plegada de abajo.
  const main = g.all ? options.filter((o) => o.featured) : options;
  const cards = main.length ? main : options;

  function choose(next: string) {
    if (next === selected) return;
    setSelected(next);
    setAdded(false);
    // La casilla se marca otra vez solo si los requisitos de esa opción son otros.
    const other = def.plan({ group: g.id, item: options.find((o) => o.slug === next) ?? null, sel, EN, viaChat, tabs }).confirm;
    if (other?.label[0] !== plan.confirm?.label[0]) setConfirmed(false);
    setErrors((prev) => ({ ...prev, option: false, ...(byId ? { field: false } : {}) })); // el ID se comprueba otra vez
    setNotice(null);
    window.history.replaceState(null, "", `/games/${def.slug}/${next}`);
  }

  function pick(key: string, id: string) {
    setSel((prev) => ({ ...prev, [key]: id }));
    setErrors((prev) => ({ ...prev, [key]: false, ...(byId ? { field: false } : {}) })); // p. ej. el servidor: el ID se comprueba otra vez
    setNotice(null);
  }

  function validate(): boolean {
    const e: Record<string, boolean> = {};
    if (!p) e.option = true;
    for (const c of plan.chips) if (!sel[c.key]) e[c.key] = true;
    if (plan.field && !(plan.field.valid ?? ((v: string) => v.trim().length > 0))(field)) e.field = true;
    if (plan.zone && !server) e.zone = true;
    if (plan.confirm && !confirmed) e.confirm = true;
    setErrors(e);
    if (e.option) {
      setNotice(EN ? `${chooseText} in step 1.` : `${chooseText} en el paso 1.`);
      optionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    const missing = plan.chips.find((c) => e[c.key]);
    if (missing) {
      setNotice(L(missing.notice));
      detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return false;
    }
    if (e.confirm && plan.confirm) {
      // A la casilla, no al inicio del paso 2: en el celular los requisitos ocupan más que la pantalla.
      setNotice(L(plan.confirm.error));
      confirmRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      confirmRef.current?.querySelector("input")?.focus({ preventScroll: true });
      return false;
    }
    if ((e.field && plan.field) || (e.zone && plan.zone)) {
      setNotice(e.field && plan.field ? L((field.trim() && plan.field.wrong) || plan.field.error) : L(plan.zone!.error));
      fieldRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      fieldRef.current?.querySelectorAll("input")[e.field ? 0 : 1]?.focus({ preventScroll: true });
      return false;
    }
    setNotice(null);
    return true;
  }

  /** Datos completos y, si este juego se recarga solo, un ID que existe. */
  async function ready(): Promise<boolean> {
    if (busy.current || !validate()) return false;
    if (!byId) return true;
    busy.current = true;
    const r = await check.confirm();
    busy.current = false;
    if (r === "ok" || r === "stale") return r === "ok"; // «stale»: cambió los datos o salió de la página mientras se comprobaba
    if (r === "bad" || r === "region") setErrors((prev) => ({ ...prev, field: true }));
    setNotice(r === "look" ? lookNotice(EN) : r === "region" ? regionError(EN, idName, place) : playerCheckError(EN, idName, place, kind ?? "id"));
    fieldRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }

  function cartLine(p: typeof options[number]) {
    const { price, priceOld } = priceOf(p);
    const cart = def.cart?.(p, sel, EN) ?? { slug: p.slug, name: title };
    return {
      slug: cart.slug, name: cart.name, img: p.img,
      price, priceOld,
      region: p.region, format: p.format, tabLabel: EN ? p.tabLabelEN || p.tabLabel : p.tabLabel,
      orderData: {
        platform: plan.chips.some((c) => c.key === "platform") ? sel.platform ?? undefined : undefined,
        server,
        // Un ID con espacios («123 456») es el mismo jugador: sin ellos no abre otra línea.
        ...(plan.field ? { [plan.field.key]: plan.field.key === "uid" ? field.replace(/\s/g, "") : field.trim() } : {}),
      },
    };
  }

  async function onBuy() {
    if (!(await ready()) || !p) return;
    addItem(cartLine(p), { bump: false }); // ya en el carrito: actualiza sus datos sin sumar otra unidad
    router.push("/checkout");
  }

  async function onAdd() {
    if (!(await ready()) || !p) return;
    const line = cartLine(p), key = lineKey(line);
    if (inCartNow.some((i) => lineKey(i) === key && i.quantity >= maxQuantity(i))) {
      setNotice(EN ? "It's already in your cart: one per account. For another account, change the ID." : "Ya está en tu carrito: es uno por cuenta. Para otra cuenta, cambia el ID.");
      return;
    }
    addItem(line);
    setAdded(true);
    setTimeout(() => setAdded(false), 2500);
  }

  function onWish() {
    if (!p) return;
    const { price, priceOld } = priceOf(p);
    toggleWish({
      slug: p.slug, name: title, img: p.img, price, priceOld,
      region: p.region, format: p.format, tabLabel: p.tabLabel, game: def.name, gameSlug: def.slug,
    });
  }

  const cur = p ? priceOf(p) : null;
  const gets = p?.gets ? L(p.gets) : null;
  const hasStep2 = plan.chips.length > 0 || !!plan.notices || !!plan.access;

  return (
    <>
      <Navbar />
      <main className="pb-28 lg:pb-0" style={{ background:"var(--bg)", minHeight:"100vh" }}>

        {TABS.length > 1 && <PurchaseTabs tabs={TABS} active={g.id} />}

        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <PurchaseCrumbs EN={EN} game={def.name} href={`/games/${def.slug}`} label={L(g.section)} />
          <PurchaseHeader rating={<ReviewBadge game={def.slug} EN={EN} href="#resenas" />} title={L(g.title)} line={L(plan.line ?? def.line)} />

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 lg:gap-6 items-start">
            {/* En el celular: paso 1 → paso 2 → resumen → cómo funciona */}
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              <div className="order-1">
                <Step ref={optionRef} n={1} title={L(g.step1)}>
                  <OptionGrid
                    label={L(g.section)} oneRow={!!g.all && cards.length === 5}
                    selected={p?.slug ?? null}
                    onSelect={choose}
                    options={cards.map((o) => ({
                      id: o.slug, img: o.img, ...priceOf(o),
                      title: EN ? o.nameEN || o.name : o.name,
                      badge: o.badge || undefined, badgeLabel: o.badge ? badge(o.badge) : undefined,
                    }))}
                  />
                  {g.all && options.length > cards.length && (
                    <AllAmounts
                      title={`${L(g.all.title)} (${options.length})`} hint={L(g.all.hint(options[0].short ?? [options[0].name, options[0].name], options.at(-1)!.short ?? [options.at(-1)!.name, options.at(-1)!.name]))}
                      open={options.some((o) => o.slug === slug && !cards.includes(o))}
                      selected={p?.slug ?? null} onSelect={choose}
                      options={options.map((o) => {
                        const name = EN ? o.nameEN || o.name : o.name;
                        return { id: o.slug, name, label: o.short ? L(o.short) : name, price: priceOf(o).price };
                      })}
                    />
                  )}
                  {errors.option && <p className="text-xs mt-2" style={{ color:"#DC2626" }}>{chooseText}</p>}
                </Step>
              </div>

              {hasStep2 && (
                <div className="order-2">
                  <Step ref={detailsRef} n={2} title={L(plan.step2 ?? (["Tu cuenta", "Your account"] as const))}>
                    <div className="[&>*:first-child]:mt-0">
                    {plan.chips.length > 0 && <div className="space-y-5">
                      {plan.chips.map((c) => (
                        <ChoiceChips key={c.key}
                          label={L(c.label)}
                          value={sel[c.key] ?? null}
                          onChange={(id) => pick(c.key, id)}
                          error={errors[c.key] ? L(c.error) : undefined}
                          options={c.options.map((o) => ({
                            id: o.id, label: typeof o.label === "string" ? o.label : L(o.label), wide: o.wide,
                            icon: o.icon ? <PlatformIcon id={o.id} size={18} /> : undefined,
                          }))}
                        />
                      ))}
                    </div>}
                    {plan.notices}
                    {plan.confirm && (
                      <label ref={confirmRef} className="mt-4 flex items-start gap-3 rounded-xl px-3.5 py-3 cursor-pointer select-none text-sm"
                        style={{ border: `1px solid ${errors.confirm ? "#DC2626" : "var(--border)"}`, background: "var(--card)", color: "var(--text)" }}>
                        <input type="checkbox" checked={confirmed} className="mt-0.5 w-4 h-4 flex-shrink-0 accent-[var(--primary)]"
                          onChange={(ev) => { setConfirmed(ev.target.checked); setErrors((prev) => ({ ...prev, confirm: false })); setNotice(null); }} />
                        <span>
                          {L(plan.confirm.label)}
                          {errors.confirm && <span className="block text-xs mt-1" style={{ color: "#DC2626" }}>{L(plan.confirm.error)}</span>}
                        </span>
                      </label>
                    )}
                    {plan.access && <AccessNotice viaChat={viaChat} EN={EN} account={plan.access} />}
                    </div>
                  </Step>
                </div>
              )}

              <div className="order-4">
                <HowItWorks steps={plan.how.steps} faqs={plan.how.faqs} />
              </div>

              <div className="order-5 empty:hidden">
                <CustomerReviews EN={EN} game={def.slug} gameName={def.name} />
              </div>
            </div>

            <div className="order-3 lg:sticky lg:top-[180px] space-y-4">
              <OrderSummary
                img={p?.img} title={p ? title : chooseText}
                rows={[
                  ...(gets && gets !== title ? [{ label: EN ? "You get" : "Recibes", value: gets }] : []),
                  ...plan.rows,
                ]}
                price={cur?.price ?? null} priceOld={cur?.priceOld ?? null}
                inCart={!!cartSlug && isInCart(cartSlug)} added={added} wished={!!p && isWished(p.slug)}
                onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice} checking={check.confirming}
                accessSlugs={cartSlug ? [cartSlug] : options.map((o) => def.cart?.(o, sel, EN).slug ?? o.slug)}
              >
                {plan.field && (
                  <div ref={fieldRef} className="space-y-3 scroll-mt-40">
                    <div className={plan.zone ? "grid grid-cols-[minmax(0,1fr)_112px] gap-2.5 items-start" : undefined}>
                      <TextField id={`${game}-${plan.field.key}`} label={L(plan.field.label)} value={field} autoComplete="off"
                        placeholder={L(plan.field.placeholder)}
                        onChange={(v) => {
                          // «123456789 (2345)», tal como se copia del juego: cada número a su casilla.
                          const both = plan.zone ? /^\s*(\d{5,20})\s*[([]\s*(\d{2,6})\s*[)\]]\s*$/.exec(v) : null;
                          setFields((prev) => ({ ...prev, [plan.field!.key]: both ? both[1] : v, ...(both ? { zone: both[2] } : {}) }));
                          setErrors((prev) => ({ ...prev, field: false, ...(both ? { zone: false } : {}) })); setNotice(null);
                        }}
                        error={errors.field ? (byId && field.trim() ? (EN ? `Check your ${idName}` : `Revisa tu ${idName}`) : L((field.trim() && plan.field.wrong) || plan.field.error)) : undefined}
                        hint={plan.field.hint ? L(plan.field.hint) : undefined} />
                      {plan.zone && (
                        <TextField id={`${game}-zone`} label={L(plan.zone.label)} value={zone} autoComplete="off"
                          placeholder={L(plan.zone.placeholder)}
                          onChange={(v) => { setFields((prev) => ({ ...prev, zone: v })); setErrors((prev) => ({ ...prev, zone: false, field: false })); setNotice(null); }}
                          error={errors.zone ? (zone.trim() ? (EN ? "Check it" : "Revísalo") : EN ? "Missing" : "Falta") : undefined} />
                      )}
                    </div>
                    {kind && <PlayerCheck check={check} EN={EN} idName={idName} place={place} kind={kind} />}
                    {plan.field.help}
                  </div>
                )}
              </OrderSummary>
            </div>
          </div>
        </div>
      </main>
      <MobileBuyBar title={p ? title : chooseText} price={cur?.price ?? null} onBuy={onBuy} checking={check.confirming} />
      <Footer />
    </>
  );
}
