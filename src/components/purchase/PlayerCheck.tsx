"use client";
// Comprobar al jugador antes de pagar (dic 2026): en los juegos que se recargan solos con el ID, la página muestra el
// nombre del jugador. Una recarga a otro ID no se puede devolver, así que un ID que no existe no deja comprar; si la
// comprobación no responde, se compra como siempre. Si ese producto no se entrega solo, aquí no se ve nada.
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleHelp, Loader2, TriangleAlert } from "lucide-react";
import { api } from "@/lib/api";

type Status = "off" | "valid" | "invalid" | "format" | "unavailable";
interface Result { status: Status; name?: string }
interface Reply { success: boolean; enabled: boolean; status?: Exclude<Status, "off">; name?: string }

const DEBOUNCE_MS = 700;
// Al pulsar Comprar se espera la respuesta como mucho este tiempo (menos si aún no se sabe si este juego se comprueba).
const BUY_WAIT_MS = 6_000, FIRST_WAIT_MS = 2_500;

export interface PlayerCheckState {
  view: "none" | "checking" | Exclude<Status, "off">;
  name?: string;
  /** Pulsó Comprar y se espera la respuesta: los botones lo muestran. */
  confirming: boolean;
  /** Al pulsar Comprar: termina la comprobación. «ok» = seguir · «bad» = ese ID no sirve · «stale» = mientras tanto cambió
   *  los datos o salió de la página: no seguir (se llevaría los de antes). */
  confirm: () => Promise<"ok" | "bad" | "stale">;
}

/** `product` null = aún no hay nada que comprobar (falta elegir la cantidad, el servidor o el método). */
export function usePlayerCheck({ product, uid, server }: { product: string | null; uid: string; server?: string }): PlayerCheckState {
  const id = uid.trim();
  const key = product && id ? JSON.stringify({ product, uid: id, ...(server ? { server } : {}) }) : null;
  const [results, setResults] = useState<Record<string, Result>>({});
  const [on, setOn] = useState(false); // ya sabemos que este juego se comprueba (hasta entonces no se muestra nada)
  const [confirming, setConfirming] = useState(false);
  const [manual, setManual] = useState<Record<string, true>>({}); // productos que no se entregan solos: no se pregunta más
  const pending = useRef(new Map<string, Promise<Result>>());
  const current = useRef<string | null | undefined>(key); // lo que hay ahora en pantalla; undefined = ya salió de la página
  useEffect(() => { current.current = key; }, [key]);
  useEffect(() => () => { current.current = undefined; }, []);

  const ask = useCallback((k: string): Promise<Result> => {
    const running = pending.current.get(k);
    if (running) return running;
    const run = api<Reply>("/player-check", {
      method: "POST", body: k, signal: AbortSignal.timeout(20_000),
    }).then(({ data }): Result => {
      const r: Result = !data ? { status: "unavailable" } : !data.enabled ? { status: "off" } : { status: data.status ?? "unavailable", name: data.name };
      if (data?.enabled) setOn(true);
      else if (data) setManual((prev) => ({ ...prev, [(JSON.parse(k) as { product: string }).product]: true }));
      setResults((prev) => ({ ...prev, [k]: r }));
      // Lo que no se pudo comprobar se vuelve a preguntar la próxima vez.
      if (r.status === "unavailable") pending.current.delete(k);
      return r;
    });
    pending.current.set(k, run);
    return run;
  }, []);

  const result = key ? results[key] : undefined;
  const skip = !product || !!manual[product];
  useEffect(() => {
    if (!key || skip || result || id.length < 5) return; // mientras escribe, desde 5 cifras
    const t = setTimeout(() => void ask(key), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [key, skip, id, result, ask]);

  const status = result?.status;
  const wait = on && status !== "unavailable" ? BUY_WAIT_MS : FIRST_WAIT_MS;
  const confirm = useCallback(async () => {
    if (!key || skip) return "ok" as const;
    setConfirming(true);
    const r = await Promise.race([ask(key), new Promise<Result>((ok) => setTimeout(() => ok({ status: "unavailable" }), wait))]);
    setConfirming(false);
    if (current.current !== key) return "stale" as const;
    return r.status === "invalid" || r.status === "format" ? "bad" as const : "ok" as const;
  }, [key, skip, ask, wait]);

  return {
    view: !key || skip || status === "off" ? "none" : status === "unavailable" ? (on ? "unavailable" : "none")
      : status ?? (on && (confirming || id.length >= 5) ? "checking" : "none"),
    name: result?.name, confirming, confirm,
  };
}

/** Texto del error al pulsar Comprar con un ID que no sirve. */
export const playerCheckError = (EN: boolean, idName: string, hasServer = false) => EN
  ? `We can't find a player with that ${idName}. Check it${hasServer ? " and the server" : ""} before paying.`
  : `No encontramos un jugador con ese ${idName}. Revísalo${hasServer ? ", junto con el servidor," : ""} antes de pagar.`;

export function PlayerCheck({ check, EN, idName, hasServer = false }: { check: PlayerCheckState; EN: boolean; idName: string; hasServer?: boolean }) {
  const v = check.view;
  const box = (color: string, icon: React.ReactNode, text: React.ReactNode) => (
    <div className="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-snug"
      style={{ border: `1px solid ${color}66`, background: `${color}14`, color: "var(--text)" }}>
      <span className="flex-shrink-0 mt-0.5" style={{ color }}>{icon}</span>
      <span className="min-w-0 break-words">{text}</span>
    </div>
  );
  return (
    <div aria-live="polite" className="empty:hidden">
      {v === "checking" && box("#64748B", <Loader2 size={17} className="animate-spin" />, EN ? "Looking up the player…" : "Buscando al jugador…")}
      {v === "valid" && box("#16A34A", <CheckCircle2 size={17} />, check.name
        ? <>{EN ? "Player found: " : "Jugador encontrado: "}<strong>{check.name}</strong>
            <span className="block text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              {EN ? "If that's not you, fix it now: a top-up sent to another player can't be reversed."
                  : "Si no eres tú, corrígelo ahora: una recarga enviada a otro jugador no se puede devolver."}
            </span></>
        : EN ? "The player exists. Check that it's your account before paying." : "El jugador existe. Revisa que sea tu cuenta antes de pagar.")}
      {v === "invalid" && box("#DC2626", <TriangleAlert size={17} />, playerCheckError(EN, idName, hasServer))}
      {v === "format" && box("#DC2626", <TriangleAlert size={17} />, EN ? `That ${idName} isn't valid: it only has numbers. Copy all of it, as shown in the game.` : `Ese ${idName} no es válido: solo lleva números. Cópialo completo, como aparece en el juego.`)}
      {v === "unavailable" && box("#D97706", <CircleHelp size={17} />, EN
        ? `We couldn't check this ${idName} right now. You can still buy: double-check it's correct.`
        : `Ahora no pudimos comprobar este ${idName}. Puedes comprar igual: revisa que esté bien escrito.`)}
    </div>
  );
}
