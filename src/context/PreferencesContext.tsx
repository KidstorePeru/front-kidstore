"use client";

import {
  createContext, useContext, useState, useEffect, useLayoutEffect,
  ReactNode, useCallback,
} from "react";
import { usePathname } from "next/navigation";
import { applyTheme, useTheme, type Theme } from "@/lib/theme";
import { USD_FALLBACK, validUsdRate } from "@/lib/rates";
import { amountText } from "@/lib/money";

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
   * formatPrice(penPrice, onlySoles?)
   * Recibe un precio en PEN (S/) y lo convierte a la moneda seleccionada.
   * Usa el tipo de cambio del día (/api/rates)
   * Ejemplo: formatPrice(14.99) → "S/ 14.99" | "$4.03"
   * onlySoles: se paga solo en soles (Monedas de TikTok) y así se muestra, aunque vea la web en dólares.
   */
  formatPrice: (penPrice: number, onlySoles?: boolean) => string;
  /** Símbolo de la moneda activa: "S/" | "$" */
  currencySymbol: string;
  /** Ya se sabe con qué tipo de cambio se cobra (como mucho tarda dos intentos de 8 s). */
  ratesReady:  boolean;
  /** false: no se pudo consultar el de hoy y se usa el de reserva (quien paga en dólares lo ve explicado). */
  ratesLive:   boolean;
  /** Tipos de cambio actuales base PEN */
  rates: Record<Currency, number>;
}

// Con el almacenamiento bloqueado, leer o guardar lanza un error: la elección vale para esta visita.
const readSaved = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* sin almacenamiento */ } };

const RATES_MS = 8_000;
/** Pregunta el tipo de cambio sin esperar más de 8 s. null = no hubo respuesta que sirva. */
async function askRate(retry: boolean): Promise<{ usd: number; live: boolean } | null> {
  const cut = new AbortController();
  const timer = setTimeout(() => cut.abort(), RATES_MS);
  try {
    const d = await (await fetch("/api/rates", { signal: cut.signal, ...(retry ? { cache: "no-store" } : {}) })).json();
    const usd = validUsdRate(d?.USD);
    return usd ? { usd, live: d.live !== false } : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

const PreferencesContext = createContext<Preferences>({
  lang:           "ES",
  currency:       "PEN",
  theme:          "light",
  setLang:        () => {},
  setCurrency:    () => {},
  setTheme:       () => {},
  formatPrice:    (p) => `S/ ${amountText(p)}`,
  currencySymbol: "S/",
  ratesReady:     false,
  ratesLive:      false,
  rates:          FALLBACK,
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [lang,       setLangRaw]     = useState<Lang>("ES");
  const [currency,   setCurrencyRaw] = useState<Currency>("PEN");
  const { theme, setPref: setTheme } = useTheme(); // lo decide lib/theme.ts antes de pintar
  const pathname = usePathname();
  const [rates,      setRates]       = useState<Record<Currency, number>>(FALLBACK);
  const [ratesReady, setRatesReady]  = useState(false);
  const [ratesLive,  setRatesLive]   = useState(false);

  // Cargar preferencias guardadas al montar (localStorage solo existe en el cliente; leerlo en
  // el primer render provocaría un desajuste de hidratación con el HTML del servidor).
  /* eslint-disable react-hooks/set-state-in-effect -- carga inicial desde localStorage */
  useEffect(() => {
    const savedLang     = readSaved("kidstore_lang")     as Lang     | null;
    const savedCurrency = readSaved("kidstore_currency") as Currency | null;
    if (savedLang     && ["ES","EN"].includes(savedLang))               setLangRaw(savedLang);
    if (savedCurrency && ["PEN","USD"].includes(savedCurrency))         setCurrencyRaw(savedCurrency);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Wrappers que persisten en localStorage
  const setLang     = (l: Lang)     => { setLangRaw(l);     save("kidstore_lang",     l); };
  const setCurrency = (c: Currency) => { setCurrencyRaw(c); save("kidstore_currency", c); };

  // La tienda y el panel guardan cada uno su tema: al pasar de una a otro se aplica el que toca. Antes de pintar: cuando el
  // servidor no pudo dar la página (producto que no existe), React crea el <html> en claro y sin los scripts del <head>.
  const admin = pathname?.startsWith("/admin") ?? false;
  useLayoutEffect(() => { applyTheme(); }, [admin]);

  useEffect(() => {
    document.documentElement.lang = lang === "EN" ? "en" : "es";
  }, [lang]);

  // Tipo de cambio diario — base PEN. Se pide una vez y, si no responde, otra; mientras solo haya el de reserva, se vuelve a
  // pedir al recuperar la conexión o al volver a la pestaña.
  useEffect(() => {
    let alive = true, live = false, asking = false;
    const load = async (tries: number) => {
      if (live || asking) return;
      asking = true;
      let got: Awaited<ReturnType<typeof askRate>> = null;
      for (let i = 0; i < tries && alive && !got; i++) {
        if (i) await new Promise((r) => setTimeout(r, 600)); // un corte de un instante
        got = await askRate(i > 0 || tries === 1);
      }
      asking = false;
      if (!alive) return;
      live = !!got?.live;
      if (got) { setRates({ PEN: 1, USD: got.usd }); setRatesLive(got.live); }
      setRatesReady(true);
    };
    const again = () => { if (document.visibilityState === "visible") void load(1); };
    void load(2);
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", again);
    return () => { alive = false; window.removeEventListener("online", again); document.removeEventListener("visibilitychange", again); };
  }, []);

  // Convierte PEN → moneda seleccionada
  const formatPrice = useCallback((penPrice: number, onlySoles = false): string => {
    const sym       = SYMBOLS[onlySoles ? "PEN" : currency];
    const converted = onlySoles ? penPrice : penPrice * rates[currency];
    return `${sym} ${amountText(converted)}`;
  }, [currency, rates]);

  const currencySymbol = SYMBOLS[currency];

  return (
    <PreferencesContext.Provider value={{
      lang, currency, theme,
      setLang, setCurrency, setTheme,
      formatPrice, currencySymbol, ratesReady, ratesLive, rates,
    }}>
      {children}
    </PreferencesContext.Provider>
  );
}

export const usePreferences = () => useContext(PreferencesContext);
