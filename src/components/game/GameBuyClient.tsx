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
import { lineKey, maxQuantity, useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useGameVisibility } from "@/hooks/useGameVisibility";
import { useVisibility } from "@/context/VisibilityContext";
import { pageTitle } from "@/lib/gameTitles";
import { PROOF_FLOW_KEYS, cleanZone, codeLogin, flowOn } from "@/lib/paymentProof";
import { TIKTOK_TERMS, tiktokUser } from "@/lib/tiktok";
import { TIKTOK_TEXT, tiktokIssue } from "@/components/checkout/tiktokCart";
import { useBadge } from "@/i18n";
import PlatformIcon from "@/components/purchase/PlatformIcon";
import PurchasePage, { Unavailable, accessFact } from "@/components/purchase/PurchasePage";
import {
  AccessNotice, AllAmounts, ChoiceChips, HowItWorks, MobileBuyBar, OptionGrid, OrderSummary, Step, StepError, goTo, TextField,
  type BuyState,
} from "@/components/purchase/PurchaseKit";
import { MAX_LINK, isBlank } from "@/components/purchase/typed";
import { PlayerCheck, lookNotice, playerCheckError, regionError, usePlayerCheck } from "@/components/purchase/PlayerCheck";
import { useKeptChoice } from "@/components/purchase/useKeptChoice";
import { usePageFaqs } from "./faqs/usePageFaqs";
import type { PageFaq } from "./faqs/types";
import { GAME_DEFS, type BuyGameId, type GameDef, type Sel, fromOrder, groupHref } from "./gameBuyConfigs";

export default function GameBuyClient({ game, group, slug, faqs }: { game: BuyGameId; group: string; slug: string | null; faqs: PageFaq[] }) {
  const def: GameDef = GAME_DEFS[game];
  const tiktok = game === "tiktok";
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const L = (t: readonly [string, string]) => (EN ? t[1] : t[0]);
  const badge = useBadge();
  const router = useRouter();
  const { items: inCartNow, addItem, isInCart } = useCart();
  const { toggle: toggleWish, isWished } = useWishlist();

  const vis = useGameVisibility(def.slug);
  const pageFaqs = usePageFaqs(def.slug, faqs);
  const { overrides } = useVisibility();
  const viaChat = flowOn(overrides, PROOF_FLOW_KEYS[def.flow]); // pedido con captura + chat en la web
  const TABS = vis.filterTabs(def.groups.map((g) => ({ id: g.id, label: L(g.tab), icon: g.icon })))
    .map((t) => ({ ...t, href: groupHref(def, t.id) }));
  const g = def.groups.find((x) => x.id === group) ?? def.groups[0];
  const options = vis.filterProducts(g.items);
  const [selected, setSelected] = useState<string | null>(slug);
  const p = options.find((o) => o.slug === selected) ?? null;

  // Pestaña oculta desde el panel o en el código (o sin productos): se avisa y se ofrecen las demás.
  const hidden = options.length === 0 || !vis.tabVisible(g.id);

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
  useKeptChoice(`${def.slug}/${g.id}`, {
    items: g.items, select: setSelected, data: { sel, fields, confirmed },
    restore: (d) => { setSel(d.sel); setFields(d.fields); setConfirmed(d.confirmed); },
    fill: (d) => { const saved = fromOrder(def, g.id, d); setSel(saved.sel); setFields(saved.fields); },
  });
  const optionRef = useRef<HTMLElement>(null);
  const detailsRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLLabelElement>(null);

  const title = p ? (EN ? p.nameEN || p.name : p.name) : "";
  const browserTitle = pageTitle(def, g.id, p);
  useEffect(() => { document.title = browserTitle; }, [browserTitle]);

  const tabs = TABS.map((t) => t.id);
  // Con una sola opción a la venta, la página ya habla de esa aunque no la haya elegido (la prueba de Nitro no pide la cuenta).
  const plan = def.plan({ group: g.id, item: p ?? (options.length === 1 ? options[0] : null), sel, EN, viaChat, tabs });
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
  if (hidden) return <Unavailable game={def} others={TABS.filter((t) => t.id !== g.id)} />;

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

  // Lo que falta para comprar (también decide el texto del botón).
  const missing: Record<string, boolean> = {};
  if (!p) missing.option = true;
  for (const c of plan.chips) if (!sel[c.key]) missing[c.key] = true;
  if (plan.field && !(plan.field.valid ?? ((v: string) => !isBlank(v)))(field)) missing.field = true;
  if (plan.zone && !server) missing.zone = true;
  if (plan.confirm && !confirmed) missing.confirm = true;
  const state: BuyState = !p ? "choose" : Object.keys(missing).length ? "data" : "ready";

  function validate(): boolean {
    const e = missing;
    setErrors(e);
    if (e.option) {
      setNotice(EN ? `${chooseText} in step 1.` : `${chooseText} en el paso 1.`);
      goTo(optionRef.current, "start");
      return false;
    }
    const chip = plan.chips.find((c) => e[c.key]);
    if (chip) {
      setNotice(L(chip.notice));
      goTo(detailsRef.current, "start");
      return false;
    }
    if (e.confirm && plan.confirm) {
      // A la casilla, no al inicio del paso 2: en el celular los requisitos ocupan más que la pantalla.
      setNotice(L(plan.confirm.error));
      goTo(confirmRef.current, "center");
      confirmRef.current?.querySelector("input")?.focus({ preventScroll: true });
      return false;
    }
    if ((e.field && plan.field) || (e.zone && plan.zone)) {
      setNotice(e.field && plan.field ? L((field.trim() && plan.field.wrong) || plan.field.error) : L(plan.zone!.error));
      goTo(fieldRef.current, "center");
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
    goTo(fieldRef.current, "center");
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
        // TikTok: el usuario limpio (sin @ ni enlace) y la constancia de que marcó la casilla: el servidor exige las dos.
        ...(tiktok ? { gameName: tiktokUser(field) ?? "", terms: TIKTOK_TERMS } : {}),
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
    const issue = tiktok ? tiktokIssue([...inCartNow, { ...line, quantity: 1 }]) : null;
    if (issue) {
      setNotice(L(TIKTOK_TEXT[issue].add));
      return;
    }
    if (inCartNow.some((i) => lineKey(i) === key && i.quantity >= maxQuantity(i))) {
      setNotice(plan.field ? (EN ? "It's already in your cart: one per account. For another account, change the ID." : "Ya está en tu carrito: es uno por cuenta. Para otra cuenta, cambia el ID.")
        : (EN ? "It's already in your cart: one per account. For another account, place another order." : "Ya está en tu carrito: es uno por cuenta. Para otra cuenta, haz otro pedido."));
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
  // TikTok también abre una sesión en su cuenta: decir «solo tu usuario» no sería verdad.
  const what = plan.access || tiktok ? undefined : plan.field?.key === "uid" ? idName : plan.field?.key === "gameName" ? (EN ? "username" : "usuario") : undefined;
  const facts = [
    ...(plan.facts ?? def.facts).map(([icon, es, en]) => ({ icon, text: EN ? en : es })),
  ];
  facts.splice(1, 0, accessFact(EN, viaChat, !!plan.access, what)); // tras el tiempo de entrega
  const hasStep2 = plan.chips.length > 0 || !!plan.notices || !!plan.access || !!plan.field;

  const fieldError = !errors.field || !plan.field ? undefined
    : byId && !missing.field ? (EN ? `Check your ${idName}` : `Revisa tu ${idName}`)
    : L((field.trim() && plan.field.wrong) || plan.field.error);

  return (
    <PurchasePage
      game={def} section={L(g.section)} title={L(g.title)} facts={facts} tabs={TABS} activeTab={g.id}
      steps={<>
        <Step ref={optionRef} n={1} title={L(g.step1)} done={!!p}>
          <OptionGrid
            label={L(g.section)} oneRow={!!g.all && cards.length === 5} onlySoles={tiktok}
            selected={p?.slug ?? null}
            onSelect={choose}
            options={cards.map((o) => ({
              id: o.slug, img: o.img, imgFit: def.imgFit, ...priceOf(o),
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
          {errors.option && <StepError>{chooseText}</StepError>}
        </Step>

        {hasStep2 && (
          <Step ref={detailsRef} n={2} title={L(plan.step2 ?? (["Tus datos", "Your details"] as const))}
            done={(plan.chips.length > 0 || !!plan.field || !!plan.confirm) && !Object.keys(missing).some((k) => k !== "option") && check.view !== "invalid" && check.view !== "format"}>
            <div className="space-y-4">
              {plan.chips.map((c) => (
                <ChoiceChips key={c.key}
                  label={L(c.label)}
                  value={sel[c.key] ?? null}
                  onChange={(id) => pick(c.key, id)}
                  error={errors[c.key] ? L(c.error) : undefined}
                  hint={c.hint ? L(c.hint) : undefined}
                  options={c.options.map((o) => ({
                    id: o.id, label: typeof o.label === "string" ? o.label : L(o.label), wide: o.wide,
                    icon: o.icon ? <PlatformIcon id={o.id} size={18} /> : undefined,
                  }))}
                />
              ))}
              {plan.notices}
              {plan.confirm && (
                <div>
                  <label ref={confirmRef}
                    className={`flex cursor-pointer select-none items-start gap-3 rounded-xl bg-card px-3.5 py-3 text-sm leading-snug text-ink ring-1 transition-colors hover:bg-card-hover ${errors.confirm ? "ring-danger" : confirmed ? "ring-primary" : "ring-line-strong"}`}>
                    <input type="checkbox" checked={confirmed} className="mt-px h-5 w-5 flex-shrink-0 accent-primary"
                      aria-invalid={!!errors.confirm} aria-describedby={errors.confirm ? `${game}-confirm-help` : undefined}
                      onChange={(ev) => { setConfirmed(ev.target.checked); setErrors((prev) => ({ ...prev, confirm: false })); setNotice(null); }} />
                    <span>{L(plan.confirm.label)}</span>
                  </label>
                  {errors.confirm && <p id={`${game}-confirm-help`} role="alert" className="field-error">{L(plan.confirm.error).replace(/ \((paso|step) 2\)/, "")}</p>}
                </div>
              )}
              {plan.field && (
                <div ref={fieldRef} className="max-w-xl space-y-3 scroll-mt-40">
                  <div className={plan.zone ? "grid grid-cols-[minmax(0,1fr)_112px] items-start gap-2.5" : undefined}>
                    <TextField id={`${game}-${plan.field.key}`} label={L(plan.field.label)} value={field} autoComplete="off"
                      placeholder={L(plan.field.placeholder)} numeric={kind === "id"} maxLength={plan.field.key === "link" ? MAX_LINK : undefined}
                      onChange={(v) => {
                        // «123456789 (2345)», tal como se copia del juego: cada número a su casilla.
                        const both = plan.zone ? /^\s*(\d{5,20})\s*[([]\s*(\d{2,6})\s*[)\]]\s*$/.exec(v) : null;
                        setFields((prev) => ({ ...prev, [plan.field!.key]: both ? both[1] : v, ...(both ? { zone: both[2] } : {}) }));
                        setErrors((prev) => ({ ...prev, field: false, ...(both ? { zone: false } : {}) })); setNotice(null);
                      }}
                      error={fieldError}
                      hint={plan.field.hint ? L(plan.field.hint) : undefined} />
                    {plan.zone && (
                      <TextField id={`${game}-zone`} label={L(plan.zone.label)} value={zone} autoComplete="off" numeric
                        placeholder={L(plan.zone.placeholder)}
                        onChange={(v) => { setFields((prev) => ({ ...prev, zone: v })); setErrors((prev) => ({ ...prev, zone: false, field: false })); setNotice(null); }}
                        error={errors.zone ? (zone.trim() ? (EN ? "Check it" : "Revísalo") : EN ? "Missing" : "Falta") : undefined} />
                    )}
                  </div>
                  {kind && <PlayerCheck check={check} EN={EN} idName={idName} place={place} kind={kind} />}
                  {plan.field.help}
                </div>
              )}
              {plan.access && <AccessNotice viaChat={viaChat} EN={EN} account={plan.access} byCode={codeLogin(def.flow)} />}
            </div>
          </Step>
        )}
      </>}
      how={<HowItWorks steps={plan.how.steps} faqs={[...plan.how.faqs, ...pageFaqs]} />}
      summary={
        <OrderSummary
          img={p?.img} imgFit={def.imgFit} title={p ? title : chooseText}
          rows={p ? [
            ...(gets && gets !== title ? [{ label: EN ? "You get" : "Recibes", value: gets }] : []),
            ...plan.rows,
          ] : []}
          price={cur?.price ?? null} priceOld={cur?.priceOld ?? null} state={state}
          inCart={!!cartSlug && isInCart(cartSlug)} added={added} wished={!!p && isWished(p.slug)}
          onBuy={onBuy} onAdd={onAdd} onWish={onWish} notice={notice} checking={check.confirming}
          accessSlugs={cartSlug ? [cartSlug] : options.map((o) => def.cart?.(o, sel, EN).slug ?? o.slug)} onlySoles={tiktok}
        />
      }
      bar={<MobileBuyBar title={p ? title : chooseText} price={cur?.price ?? null} state={state} onBuy={onBuy} checking={check.confirming} onlySoles={tiktok} />}
    />
  );
}
