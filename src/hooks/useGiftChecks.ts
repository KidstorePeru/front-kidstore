"use client";
// Comprobación de los regalos de la tienda de Fortnite (lib/giftCheck.ts) para la ficha del objeto y la página de compra.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { checkGift, giftsPower, groupKey, keepKnown, learnPower, MIN_NAME, noAnswer, type GiftAnswer, type GiftGroup } from "@/lib/giftCheck";

/** Lo que ya se sabe vale este rato: la amistad y la tienda cambian. */
const FRESH_MS = 3 * 60_000;
/** Un «no» (como en el servidor): recién cambiada la tienda, un objeto nuevo tarda un minuto en aparecer. Al pulsar comprar se pregunta otra vez. */
const NO_MS = 20_000;
/** Sin respuesta (Fortnite o el cupo de preguntas por minuto) se vuelve a probar solo, unas pocas veces. */
const AGAIN_MS = 20_000, AGAIN_MAX = 4;
interface Known { answer: GiftAnswer | null; at: number; tries: number }
const fresh = (k?: Known) => !!k && Date.now() - k.at < (noAnswer(k.answer) ? 10_000 : k.answer?.items?.some((i) => i.ok === false) ? NO_MS : FRESH_MS);

export interface GiftChecks {
  /** undefined = todavía no se sabe · null = ese regalo va a mano, como siempre. */
  of: (g: GiftGroup) => GiftAnswer | null | undefined;
  busy: (g: GiftGroup) => boolean;
  /** «Ya los agregué»: se le vuelve a preguntar a Fortnite. */
  refresh: (g: GiftGroup) => void;
  /** Al pulsar comprar: termina de comprobar lo que falte, sin esperar más de `maxMs`. */
  ensure: (maxMs: number) => Promise<(GiftAnswer | null)[]>;
}

/** `delay`: mientras escribe el nombre, cuánto se espera para preguntar. */
export function useGiftChecks(groups: GiftGroup[], delay = 0): GiftChecks {
  const [known, setKnown] = useState<Record<string, Known>>({});
  const [asking, setAsking] = useState<Record<string, true>>({});
  const flights = useRef(new Map<string, Promise<GiftAnswer | null>>());
  const signature = JSON.stringify(groups.filter((g) => g.player.trim()));
  const list = useMemo(() => JSON.parse(signature) as GiftGroup[], [signature]);

  const ask = useCallback((g: GiftGroup, refresh = false): Promise<GiftAnswer | null> => {
    const key = groupKey(g), flight = refresh ? `${key}|r` : key, going = flights.current.get(flight);
    if (going) return going;
    setAsking((p) => ({ ...p, [key]: true }));
    const run = checkGift(g, refresh).then((answer) => {
      // Preguntó otra vez y no hubo respuesta: vale más lo que ya sabía que «no pudimos comprobar».
      setKnown((p) => { const had = p[key]?.answer; return { ...p, [key]: { at: Date.now(), tries: noAnswer(answer) ? (p[key]?.tries ?? 0) + 1 : 0, answer: had && answer && noAnswer(answer) && !noAnswer(had) ? keepKnown(had, answer, refresh) : answer } }; });
      return answer;
    }).finally(() => {
      flights.current.delete(flight);
      setAsking((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k !== key)) as Record<string, true>);
    });
    flights.current.set(flight, run);
    return run;
  }, []);

  const pending = list.filter((g) => known[groupKey(g)] === undefined && (!delay || g.player.trim().length >= MIN_NAME));
  const todo = JSON.stringify(pending);
  useEffect(() => {
    const wanted = JSON.parse(todo) as GiftGroup[];
    if (!wanted.length) return;
    const t = setTimeout(() => wanted.forEach((g) => void ask(g)), delay);
    return () => clearTimeout(t);
  }, [todo, delay, ask]);

  const again = JSON.stringify(list.filter((g) => { const k = known[groupKey(g)]; return k && noAnswer(k.answer) && k.tries < AGAIN_MAX; }));
  useEffect(() => {
    const wanted = JSON.parse(again) as GiftGroup[];
    if (!wanted.length) return;
    const t = setInterval(() => { if (document.visibilityState === "visible") wanted.forEach((g) => void ask(g)); }, AGAIN_MS);
    return () => clearInterval(t);
  }, [again, ask]);

  // Que al pulsar comprar ya se sepa si están encendidos.
  const some = delay > 0 || list.length > 0;
  useEffect(() => { if (some) void learnPower(); }, [some]);

  const ensure = useCallback(async (maxMs: number): Promise<(GiftAnswer | null)[]> => {
    const upTo = <T,>(p: Promise<T>, ms: number, late: T) => Promise.race([p, new Promise<T>((ok) => setTimeout(() => ok(late), ms))]);
    const missing = list.some((g) => !fresh(known[groupKey(g)]));
    if (missing && giftsPower() === null) await upTo(learnPower(), maxMs / 4, undefined);
    // Apagados, o nuestro servidor ni contesta: se compra como siempre, sin más espera.
    const on = giftsPower();
    return Promise.all(list.map((g) => {
      const k = known[groupKey(g)];
      if (k && fresh(k)) return k.answer;
      if (!on) return on === false ? null : ({ status: "unavailable_api", offline: true } as GiftAnswer);
      // Ya se había dicho que no le puede llegar y ahora nadie contesta: sigue siendo que no.
      const no = k?.answer?.items?.some((i) => i.ok === false) ? k.answer : null;
      return upTo(ask(g), maxMs, { status: "unavailable_api", offline: true } as GiftAnswer).then((a) => (no && noAnswer(a) ? no : a));
    }));
  }, [list, known, ask]);

  return {
    of: (g) => known[groupKey(g)]?.answer,
    busy: (g) => !!asking[groupKey(g)],
    refresh: (g) => void ask(g, true),
    ensure,
  };
}
