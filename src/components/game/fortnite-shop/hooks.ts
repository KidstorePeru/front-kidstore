"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { realNow, syncClock } from "@/lib/clock";
import type { ApiEntry } from "./model";

/* ── Datos de la tienda ──────────────────────────────────────────────
   Se piden a nuestro proxy /api/fortnite-shop (mismos datos que fortnite-api.com
   /v2/shop): si el proveedor cae, el proxy devuelve la última tienda buena
   marcada `_stale` en vez de un error. */

const CACHE_TTL_MS = 10 * 60 * 1000;
const RETRY_MS = 90_000; // la rotación tarda un poco en llegar al proveedor
const ES = "es-419";
type NamesEs = Record<string, string> | null;
const cache = new Map<string, { entries: ApiEntry[]; date: string; namesEs: NamesEs; ts: number }>();

// La tienda rota todos los días a las 00:00 UTC (hora del servidor: hay celulares con el reloj cambiado).
export function nextShopReset(now = realNow()): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}
export const isToday = (date: string | null, now = realNow()) => !!date && Date.parse(date) >= nextShopReset(now) - 86_400_000;

interface ShopState {
  status: "loading" | "ready" | "error";
  entries: ApiEntry[] | null;
  date: string | null;
  // Nombres de sección en español por id (los añade el proxy cuando la tienda va en otro idioma).
  namesEs: NamesEs;
  stale: boolean;
}

/** `initial`: la tienda que ya vino dibujada del servidor (en español). Con ella, el catálogo completo se pide cuando el
 *  navegador queda libre, o ya mismo si hace falta (`eager`: abrió un objeto, busca o cambió de idioma). */
export function useShopData(apiLang: string, initial: { date: string; stale: boolean } | null, eager: boolean) {
  const [state, setState] = useState<ShopState>({
    status: initial ? "ready" : "loading",
    entries: null,
    date: initial?.date ?? null,
    namesEs: null,
    stale: initial?.stale ?? false,
  });
  const [reloadKey, setReloadKey] = useState(0);
  const forceRef = useRef(false);
  const [idle, setIdle] = useState(!initial);
  const start = idle || eager || apiLang !== ES || reloadKey > 0;

  useEffect(() => {
    if (start) return undefined;
    const go = () => setIdle(true);
    if (typeof window.requestIdleCallback !== "function") { // Safari
      const id = setTimeout(go, 1500);
      return () => clearTimeout(id);
    }
    const id = window.requestIdleCallback(go, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }, [start]);

  const quiet = !!initial; // ya hay tienda en pantalla: la primera carga no se anuncia
  useEffect(() => {
    if (!start) return undefined;
    const force = forceRef.current;
    forceRef.current = false;
    const hit = cache.get(apiLang);
    if (!force && hit && Date.now() - hit.ts < CACHE_TTL_MS && isToday(hit.date)) {
      // Sincroniza con la caché del módulo al cambiar de idioma (sistema externo al estado).
      setState({ status: "ready", entries: hit.entries, date: hit.date, namesEs: hit.namesEs, stale: false });
      return undefined;
    }
    const ctrl = new AbortController();
    // La tienda anterior sigue visible mientras llega la nueva (cambio de idioma o recarga).
    if (force || !quiet || apiLang !== ES) setState((s) => ({ ...s, status: "loading" }));
    // La respuesta caduca como mucho al cambiar la tienda; «Actualizar» y la recarga automática se la saltan.
    fetch(`/api/fortnite-shop?language=${encodeURIComponent(apiLang)}`, { signal: ctrl.signal, cache: force ? "reload" : "default" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const entries = json?.data?.entries;
        if (json?.status !== 200 || !Array.isArray(entries)) throw new Error("Respuesta inesperada de la tienda");
        const stale = Boolean(json._stale);
        const namesEs: NamesEs = json._sectionNamesEs ?? null;
        if (!stale) cache.set(apiLang, { entries, date: json.data.date, namesEs, ts: Date.now() });
        setState({ status: "ready", entries, date: json.data.date, namesEs, stale });
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setState((s) => ({ ...s, status: "error" }));
      });
    return () => ctrl.abort();
  }, [apiLang, reloadKey, start, quiet]);

  const reload = useCallback(() => {
    forceRef.current = true;
    setReloadKey((k) => k + 1);
  }, []);

  // Recarga automática ~90 s después de la rotación (00:00 UTC) y cada 90 s mientras lo que se ve no sea lo de hoy. Se mira
  // la hora cada poco en vez de un solo aplazamiento largo: con el equipo dormido los temporizadores se paran.
  const { date } = state;
  useEffect(() => { void syncClock(); }, []);
  useEffect(() => {
    if (!date) return undefined;
    const tried = realNow();
    const id = setInterval(() => {
      if (!isToday(date) && realNow() - Math.max(tried, nextShopReset() - 86_400_000) >= RETRY_MS) reload();
    }, 15_000);
    const back = () => { if (document.visibilityState === "visible" && !isToday(date)) reload(); };
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", back); };
  }, [reloadKey, date, reload]);

  return { ...state, reload };
}

/* ── Reloj compartido: un solo intervalo para todos los contadores ── */

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let clock = realNow();

function subscribeClock(fn: () => void) {
  listeners.add(fn);
  if (!timer) {
    clock = realNow();
    timer = setInterval(() => {
      clock = realNow();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(fn);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}
const getClock = () => clock;
const noClock = () => 0;
const noSubscribe = () => () => {};

// `enabled = false` deja de escuchar el reloj (tarjetas fuera de pantalla): no se vuelve a
// pintar cada segundo, y al activarse de nuevo se pone al día con la hora actual.
// En el servidor y al hidratar devuelve 0 (hora desconocida): si no, el HTML llevaría la hora del servidor.
export function useNow(enabled = true): number {
  return useSyncExternalStore(enabled ? subscribeClock : noSubscribe, getClock, noClock);
}

// Tiempo que le queda a un objeto en la tienda como DD:HH:MM:SS ("06:13:28:05").
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const parts = [Math.floor(total / 86_400), Math.floor((total % 86_400) / 3600), Math.floor((total % 3600) / 60), total % 60];
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}

export function formatCountdown(ms: number, daysLabel = "d"): string {
  if (ms <= 0) return "00:00:00";
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const hms = [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
  return d > 0 ? `${d}${daysLabel} ${hms}` : hms;
}

/* ── Visibilidad de tarjetas: un observador compartido ────────────── */

const inViewCallbacks = new WeakMap<Element, (v: boolean) => void>();
let inViewObserver: IntersectionObserver | null = null;

function getInViewObserver() {
  if (!inViewObserver) {
    inViewObserver = new IntersectionObserver(
      (records) => records.forEach((r) => inViewCallbacks.get(r.target)?.(r.isIntersecting)),
      { rootMargin: "200px 0px" },
    );
  }
  return inViewObserver;
}

export function useInView(ref: RefObject<Element | null>): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const obs = getInViewObserver();
    inViewCallbacks.set(el, setInView);
    obs.observe(el);
    return () => {
      obs.unobserve(el);
      inViewCallbacks.delete(el);
    };
  }, [ref]);
  return inView;
}

/* ── Sección activa: la que cruza la franja central de la pantalla ── */

export function useActiveSection(sectionIds: string[]): string | null {
  const [active, setActive] = useState<string | null>(sectionIds[0] ?? null);
  const key = sectionIds.join("|");

  useEffect(() => {
    const ids = key ? key.split("|") : [];
    if (!ids.length) return undefined;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (records) => {
        for (const r of records) visible.set(r.target.id, r.isIntersecting);
        const first = ids.find((id) => visible.get(id));
        if (first) setActive(first);
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [key]);

  // Si cambian las secciones (filtros, idioma) y la activa ya no existe, vale la primera.
  return active && sectionIds.includes(active) ? active : (sectionIds[0] ?? null);
}
