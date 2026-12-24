"use client";

import {
  createContext, useContext, useState, useEffect, useLayoutEffect,
  ReactNode, useCallback,
} from "react";
import { usePathname } from "next/navigation";
import { applyTheme, useTheme, type Theme } from "@/lib/theme";
import { USD_FALLBACK, validUsdRate } from "@/lib/rates";

export type Lang     = "ES" | "EN";
export type Currency = "PEN" | "USD";
export type { Theme };

const SYMBOLS: Record<Currency, string> = {
  PEN: "S/",
  USD: "$",
};

// Mientras llega el tipo de cambio del día (1 PEN en otras monedas)
const FALLBACK: Record<Currency, number> = {
  PEN: 1,
  USD: USD_FALLBACK,
};

interface Preferences {
  lang:        Lang;
  currency:    Currency;
  theme:       Theme;
  setLang:     (l: Lang)     => void;
  setCurrency: (c: Currency) => void;
  setTheme:    (t: Theme)    => void;
  /**
   * formatPrice(penPrice)
   * Recibe un precio en PEN (S/) y lo convierte a la moneda seleccionada.
   * Usa el tipo de cambio del día (/api/rates)
   * Ejemplo: formatPrice(14.99) → "S/ 14.99" | "$4.03"
   */
  formatPrice: (penPrice: number) => string;
  /** Símbolo de la moneda activa: "S/" | "$" */
  currencySymbol: string;
  ratesReady:  boolean;
  /** Tipos de cambio actuales base PEN */
  rates: Record<Currency, number>;
}

const PreferencesContext = createContext<Preferences>({
  lang:           "ES",
  currency:       "PEN",
  theme:          "light",
  setLang:        () => {},
  setCurrency:    () => {},
  setTheme:       () => {},
  formatPrice:    (p) => `S/ ${p.toFixed(2)}`,
  currencySymbol: "S/",
  ratesReady:     false,
  rates:          FALLBACK,
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang,       setLangRaw]     = useState<Lang>("ES");
  const [currency,   setCurrencyRaw] = useState<Currency>("PEN");
  const { theme, setPref: setTheme } = useTheme(); // lo decide lib/theme.ts antes de pintar
  const pathname = usePathname();
  const [rates,      setRates]       = useState<Record<Currency, number>>(FALLBACK);
  const [ratesReady, setRatesReady]  = useState(false);

  // Cargar preferencias guardadas al montar (localStorage solo existe en el cliente; leerlo en
  // el primer render provocaría un desajuste de hidratación con el HTML del servidor).
  /* eslint-disable react-hooks/set-state-in-effect -- carga inicial desde localStorage */
  useEffect(() => {
    const savedLang     = localStorage.getItem("kidstore_lang")     as Lang     | null;
    const savedCurrency = localStorage.getItem("kidstore_currency") as Currency | null;
    if (savedLang     && ["ES","EN"].includes(savedLang))               setLangRaw(savedLang);
    if (savedCurrency && ["PEN","USD"].includes(savedCurrency))         setCurrencyRaw(savedCurrency);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Wrappers que persisten en localStorage
  const setLang     = (l: Lang)     => { setLangRaw(l);     localStorage.setItem("kidstore_lang",     l); };
  const setCurrency = (c: Currency) => { setCurrencyRaw(c); localStorage.setItem("kidstore_currency", c); };

  // La tienda y el panel guardan cada uno su tema: al pasar de una a otro se aplica el que toca. Antes de pintar: cuando el
  // servidor no pudo dar la página (producto que no existe), React crea el <html> en claro y sin los scripts del <head>.
  const admin = pathname?.startsWith("/admin") ?? false;
  useLayoutEffect(() => { applyTheme(); }, [admin]);

  useEffect(() => {
    document.documentElement.lang = lang === "EN" ? "en" : "es";
  }, [lang]);

  // Tipo de cambio diario — base PEN
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/rates", { signal: controller.signal })
      .then(r => r.json())
      .then(d => {
        setRates({ PEN: 1, USD: validUsdRate(d?.USD) ?? FALLBACK.USD });
        setRatesReady(true);
      })
      .catch((err) => {
        if (err.name !== "AbortError") setRatesReady(true);
      });
    return () => controller.abort();
  }, []);

  // Convierte PEN → moneda seleccionada
  const formatPrice = useCallback((penPrice: number): string => {
    const sym       = SYMBOLS[currency];
    const converted = penPrice * rates[currency];
    return `${sym} ${converted.toFixed(2)}`;
  }, [currency, rates]);

  const currencySymbol = SYMBOLS[currency];

  return (
    <PreferencesContext.Provider value={{
      lang, currency, theme,
      setLang, setCurrency, setTheme,
      formatPrice, currencySymbol, ratesReady, rates,
    }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export const usePreferences = () => useContext(PreferencesContext);
