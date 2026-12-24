"use client";
import { useCallback, useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { Roboto_Flex } from "next/font/google";
import { usePreferences } from "@/context/PreferencesContext";
import { useFortniteExchangeRate } from "@/hooks/useFortniteExchangeRate";
import ShopHeader from "./ShopHeader";
import ShopSection from "./ShopSection";
import SectionBackgrounds from "./SectionBackgrounds";
import FilterPanel from "./FilterPanel";
import OfferModal from "./OfferModal";
import { MobileSectionNav, SectionNavRail } from "./SectionNav";
import { isToday, useActiveSection, useNow, useShopData } from "./hooks";
import { buildShop, filterShop, type Offer } from "./model";
import { SHOP_LANGS, type OfferKind, type ShopLangKey, type ShopText } from "./i18n";
import { expandShop, type SlimShop } from "./slim";
import "./fortnite-shop.css";

// Fuente de la tienda: Roboto Flex (Google Fonts, licencia OFL: uso web y comercial libre).
// Con sus ejes de anchura (wdth), anchura de las letras (XTRA) y altura de minúsculas (YTLC) es
// la libre que más se acerca a Heading Now, la de fortnite.com. next/font la descarga al
// compilar y la sirve desde nuestro dominio.
const robotoFlex = Roboto_Flex({
  subsets: ["latin"],
  axes: ["opsz", "wdth", "XTRA", "YTLC"],
  variable: "--fns-font-flex",
  display: "swap",
  preload: false, // 205 KB que retrasaban la primera foto; el título ya ocupa lo mismo con la letra de reserva
});

/** Desde las 00:00 UTC hasta que llega la tienda nueva (unos minutos) se sigue viendo la de ayer: se avisa. */
function LateNotice({ date, t }: { date: string; t: ShopText }) {
  const now = useNow();
  if (!now || isToday(date, now)) return null;
  return <div className="fns-notice" role="status"><span>{t.late}</span></div>;
}

// Réplica de la tienda de objetos oficial (orden, tamaños y diseño) con los datos de
// fortnite-api.com. El detalle de cada objeto integra el flujo de compra de KidStore.
// `initial` es la tienda de hoy que ya viene dibujada del servidor; `promo` va entre el encabezado y los objetos.
export default function FortniteShop({ initial, promo, rating }: { initial: SlimShop | null; promo?: ReactNode; rating?: ReactNode }) {
  // El idioma de la tienda es el de toda la web (se guarda en localStorage desde PreferencesContext).
  const { lang, setLang } = usePreferences();
  const langKey: ShopLangKey = lang === "EN" ? "en" : "es";
  const t = SHOP_LANGS[langKey];

  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [types, setTypes] = useState<Set<OfferKind>>(() => new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const filtering = Boolean(deferredQuery.trim()) || types.size > 0;

  const { status, entries, date, namesEs, stale, reload } = useShopData(t.apiLang, initial, openId !== null || filtering || query !== "");

  const shop = useMemo(
    () => (entries ? buildShop(entries, t, { date, namesEs }) : initial ? expandShop(initial, t) : null),
    [entries, initial, t, date, namesEs],
  );
  const offers = useMemo(() => {
    const map = new Map<string, Offer>();
    for (const s of shop?.sections ?? []) for (const g of s.groups) for (const o of g.offers) map.set(o.id, o);
    return map;
  }, [shop]);
  // Se guarda el id, no el objeto: así el detalle abierto se completa solo cuando llega el catálogo entero.
  const [lastOpen, setLastOpen] = useState<Offer | null>(null);
  const openOffer = openId === null ? null : offers.get(openId) ?? lastOpen;
  const open = useCallback((o: Offer) => { setLastOpen(o); setOpenId(o.id); }, []);

  const visibleShop = useMemo(() => (shop ? filterShop(shop, deferredQuery, types) : null), [shop, deferredQuery, types]);

  const sectionIds = useMemo(() => visibleShop?.sections.map((s) => s.domId) ?? [], [visibleShop]);
  const activeSectionId = useActiveSection(sectionIds);

  // Precio en la moneda de KidStore para las tarjetas (número estable para no romper el memo).
  const { vbucksToSoles, currencySymbol } = useFortniteExchangeRate();
  const sym = currencySymbol();
  const perVb = Number(vbucksToSoles(100_000)) / 100_000;

  const changeLang = useCallback((key: ShopLangKey) => setLang(key === "en" ? "EN" : "ES"), [setLang]);
  const toggleType = useCallback((kind: OfferKind) => {
    setTypes((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  }, []);
  const toggleFilters = useCallback(() => setFiltersOpen((v) => !v), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  const closeOffer = useCallback(() => setOpenId(null), []);

  const navProps = {
    categories: visibleShop?.categories ?? [],
    activeSectionId,
    t,
    filterCount: types.size,
    onToggleFilters: toggleFilters,
    filtersOpen,
  };

  return (
    <div className={`fnshop ${robotoFlex.variable}`}>
      {shop && <SectionBackgrounds sections={shop.sections} activeId={activeSectionId} />}

      <div className="fns-shop">
        <div className="fns-frame">
          {visibleShop && <SectionNavRail {...navProps} />}

          <div className="fns-content">
            <ShopHeader
              t={t}
              shopDate={date}
              itemCount={shop ? offers.size : null}
              langKey={langKey}
              onLang={changeLang}
              query={query}
              onQuery={setQuery}
              onRefresh={reload}
              loading={status === "loading"}
              rating={rating}
            />
            {promo && <div data-theme="dark" className="fns-promo">{promo}</div>}
            {visibleShop && <MobileSectionNav {...navProps} />}

            {filtersOpen && shop && (
              <FilterPanel
                shop={shop}
                types={types}
                onToggle={toggleType}
                onClear={() => setTypes(new Set())}
                onClose={closeFilters}
                t={t}
              />
            )}

            {shop && stale && (
              <div className="fns-notice" role="status">
                <span>{t.stale}</span>
                <button type="button" className="fns-pill-button" onClick={reload}>
                  {t.retry}
                </button>
              </div>
            )}

            {shop && !stale && date && <LateNotice date={date} t={t} />}

            {!shop && status === "loading" && (
              <div className="fns-state">
                <div className="fns-spinner" />
                <p>{t.loading}</p>
              </div>
            )}

            {!shop && status === "error" && (
              <div className="fns-state">
                <h3>{t.error}</h3>
                <p>{t.errorText}</p>
                <button type="button" className="fns-pill-button" onClick={reload}>
                  {t.retry}
                </button>
              </div>
            )}

            {visibleShop && visibleShop.sections.length === 0 && (
              <div className="fns-state">
                <p>{t.noResults}</p>
                <button
                  type="button"
                  className="fns-pill-button"
                  onClick={() => {
                    setQuery("");
                    setTypes(new Set());
                  }}
                >
                  {t.clearFilters}
                </button>
              </div>
            )}

            {visibleShop?.sections.map((section, i) => (
              <ShopSection
                key={section.id}
                section={section}
                first={i === 0}
                t={t}
                onOpen={open}
                filtering={filtering}
                sym={sym}
                perVb={perVb}
              />
            ))}
          </div>
        </div>
      </div>

      {openOffer && <OfferModal offer={openOffer} removed={!offers.has(openOffer.id)} t={t} loading={!entries && status !== "error"} onClose={closeOffer} />}
    </div>
  );
}
