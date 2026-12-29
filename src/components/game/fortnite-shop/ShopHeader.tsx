"use client";
import { useState, type ReactNode } from "react";
import { ClockIcon, CloseIcon, InfoIcon, RefreshIcon, SearchIcon } from "./Icons";
import { formatCountdown, isToday, nextShopReset, useNow } from "./hooks";
import { SHOP_LANGS, type ShopLangKey, type ShopText } from "./i18n";
import Slanted from "./Slanted";
import { introLine } from "@/lib/gameIntro";
import { hoursText } from "@/lib/serviceHours";

// Encabezado centrado sobre el fondo de la tienda (sin recuadro):
// objetos disponibles → "TIENDA DE OBJETOS" → fecha y lotes → contador → buscador, idioma y actualizar.
export default function ShopHeader({
  t,
  shopDate,
  itemCount,
  langKey,
  onLang,
  query,
  onQuery,
  onRefresh,
  loading,
  rating,
}: {
  t: ShopText;
  shopDate: string | null;
  itemCount: number | null;
  langKey: ShopLangKey;
  onLang: (k: ShopLangKey) => void;
  query: string;
  onQuery: (q: string) => void;
  onRefresh: () => void;
  loading: boolean;
  rating?: ReactNode;
}) {
  const now = useNow();
  const EN = langKey === "en";
  const [showInfo, setShowInfo] = useState(false);
  // `date` de la API es la medianoche UTC del día de la tienda: se formatea en UTC.
  // now === 0 en el servidor: sin fecha del catálogo, no se pone ninguna.
  const date = shopDate || now ? new Date(shopDate ?? now).toLocaleDateString(t.locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }) : "";

  return (
    <div className="fns-header">
      {itemCount !== null && (
        <p className="fns-header__eyebrow">
          <Slanted text={(now && shopDate && !isToday(shopDate, now) ? t.shopEyebrowOld : t.shopEyebrow)(new Intl.NumberFormat(t.locale).format(itemCount))} />
        </p>
      )}
      <h1 className="fns-header__title">
        <Slanted text={t.shopTitle} /> <span className="fns-sr-only">{t.ofFortnite}</span>
      </h1>

      <div className="fns-header__meta">
        {/* La misma fecha puede escribirse con otra coma según el navegador: no es un error de hidratación */}
        <span suppressHydrationWarning>{date.charAt(0).toUpperCase() + date.slice(1)}</span>
        <button type="button" className="fns-header__info" onClick={() => setShowInfo((v) => !v)} aria-expanded={showInfo}>
          <InfoIcon size={16} />
          {t.giftTitle}
        </button>
        {rating && <span data-theme="dark" className="fns-header__rating">{rating}</span>}
      </div>
      {showInfo && <p className="fns-header__note">{t.giftText}</p>}
      <p className="fns-header__intro">
        <span>{introLine("fortnite", "tienda", EN)}</span>{" "}
        <span>{EN ? `Deliveries: ${hoursText(true)}.` : `Entregas: ${hoursText(false)}.`}</span>
      </p>

      <div className="fns-countdown" role="timer" aria-live="off">
        <ClockIcon />
        <span className="fns-countdown__label">{t.changesIn}</span>
        <span className="fns-countdown__time">
          {now ? formatCountdown(nextShopReset(now) - now) : "--:--:--"}
        </span>
      </div>

      <div className="fns-tools">
        <label className="fns-search">
          <SearchIcon />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.search}
            autoComplete="off"
          />
          {query && (
            <button type="button" className="fns-icon-button" onClick={() => onQuery("")} aria-label={t.close}>
              <CloseIcon size={16} />
            </button>
          )}
        </label>
        <div className="fns-lang" role="group" aria-label="Idioma / Language">
          {(Object.keys(SHOP_LANGS) as ShopLangKey[]).map((key) => (
            <button
              key={key}
              type="button"
              className={key === langKey ? "is-active" : ""}
              aria-pressed={key === langKey}
              onClick={() => onLang(key)}
            >
              {SHOP_LANGS[key].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`fns-icon-button fns-refresh${loading ? " is-spinning" : ""}`}
          onClick={onRefresh}
          aria-label={t.refresh}
          title={t.refresh}
        >
          <RefreshIcon />
        </button>
      </div>
    </div>
  );
}
