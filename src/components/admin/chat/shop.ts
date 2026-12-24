"use client";
// Con qué se comprueba un pedido: la tienda de Fortnite del día (la misma que ve el cliente, con sus nombres en español y
// en inglés) y el tipo de cambio. Se pide una vez y sirve para todos los chats.
import { useEffect, useState } from "react";
import { SHOP_LANGS } from "@/components/game/fortnite-shop/i18n";
import { type ApiEntry, buildShop, type Offer } from "@/components/game/fortnite-shop/model";
import { validUsdRate } from "@/lib/rates";
import { timeoutSignal } from "@/lib/timeoutSignal";
import { isShopGift, type ShopIndex } from "./catalog";

const KEEP_MS = 10 * 60_000;
const DAY = 86_400_000;

async function offers(lang: keyof typeof SHOP_LANGS): Promise<Offer[] | null> {
  try {
    const t = SHOP_LANGS[lang];
    const res = await fetch(`/api/fortnite-shop?language=${encodeURIComponent(t.apiLang)}`, { signal: timeoutSignal(35_000), cache: "no-store" });
    const json = await res.json();
    const entries = json?.data?.entries as ApiEntry[] | undefined;
    if (!res.ok || !Array.isArray(entries) || !entries.length) return null;
    return buildShop(entries, t, { date: json.data.date }).sections.flatMap((s) => s.groups.flatMap((g) => g.offers));
  } catch { return null; }
}

export async function loadShop(): Promise<ShopIndex | null> {
  const [es, en] = await Promise.all([offers("es"), offers("en")]);
  if (!es) return null;
  const gifts: ShopIndex["gifts"] = new Map(es.map((o) => [o.id.toLowerCase(), { name: o.title, vbucks: o.price.final, img: o.images[0] ?? null }]));
  for (const o of en ?? []) { const g = gifts.get(o.id.toLowerCase()); if (g) g.nameEN = o.title; }
  return { gifts, en: !!en };
}

let cache: { at: number; shop: ShopIndex | null } | null = null;
let asking: Promise<ShopIndex | null> | null = null;
/** Vale 10 minutos y solo dentro del mismo día de la tienda (rota a las 00:00 UTC). Un fallo se vuelve a intentar al minuto. */
const today = () => !!cache && Math.floor(cache.at / DAY) === Math.floor(Date.now() / DAY);
const fresh = () => today() && Date.now() - cache!.at < (cache!.shop ? KEEP_MS : 60_000);

/** Tienda del día si alguno de estos pedidos lleva un regalo: undefined = aún no se sabe · null = no se pudo abrir. */
export function useShopIndex(items: { slug?: string }[], now: number): ShopIndex | null | undefined {
  const needed = items.some((i) => isShopGift(i.slug));
  const [shop, setShop] = useState<ShopIndex | null | undefined>(() => (today() ? cache!.shop : undefined));
  const tick = Math.floor(now / 60_000);
  useEffect(() => {
    if (!needed || fresh()) return;
    let alive = true;
    asking ??= loadShop().then((s) => { cache = { at: Date.now(), shop: s }; return s; }).finally(() => { asking = null; });
    void asking.then((s) => { if (alive) setShop(s); });
    return () => { alive = false; };
  }, [needed, tick]);
  return needed ? shop : undefined;
}

let rate: Promise<number | undefined> | null = null, rateAt = 0;
/** Soles → dólares, el mismo valor con el que se cobra (undefined = todavía no llega o no se pudo). El panel queda abierto
 *  días: se vuelve a pedir cada hora, y al momento si falló. */
export function useUsdRate(needed: boolean): number | undefined {
  const [value, setValue] = useState<number>();
  useEffect(() => {
    if (!needed) return;
    let alive = true;
    if (Date.now() - rateAt > 3_600_000) rate = null;
    if (!rate) {
      rateAt = Date.now();
      rate = fetch("/api/rates").then((r) => r.json()).then((j) => validUsdRate(j?.USD) ?? undefined).catch(() => undefined).then((v) => { if (!v) rate = null; return v; });
    }
    void rate.then((v) => { if (alive && v) setValue(v); });
    return () => { alive = false; };
  }, [needed]);
  return value;
}
