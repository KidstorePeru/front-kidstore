"use client";
// Comprobar al jugador antes de pagar (dic 2026): en los juegos que se recargan solos con el ID, la página muestra el
// nombre del jugador (en Roblox, también su foto; con un Gamepass, si está a la venta y al precio justo). Una recarga a
// otro ID no se puede devolver, así que un ID que no existe no deja comprar; si la comprobación no responde, se compra
// como siempre. Si ese producto no se entrega solo, aquí no se ve nada.
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, CircleHelp, Loader2, TriangleAlert } from "lucide-react";
import { api } from "@/lib/api";
import { robuxNumber } from "@/data/roblox";

/** Qué se comprueba: un ID del juego, un usuario de Roblox o un Gamepass. */
export type CheckKind = "id" | "roblox" | "pass";
type Status = "off" | "valid" | "invalid" | "format" | "unavailable";
interface Info {
  name?: string;
  /** Roblox: nombre para mostrar y foto de la cuenta. */
  display?: string; avatar?: string | null;
  /** Gamepass: por qué no sirve; con "price", cuesta `now` Robux y debe costar `need`. "region": esa cuenta es de otra
   *  región y la recarga no le sirve. */
  why?: "missing" | "sale" | "price" | "region"; now?: number; need?: number;
}
interface Result extends Info { status: Status }
interface Reply extends Info { success: boolean; enabled: boolean; status?: Exclude<Status, "off"> }

const DEBOUNCE_MS = 700;
// Al pulsar Comprar se espera la respuesta como mucho este tiempo (menos con un Gamepass, si aún no se sabe si se comprueba).
// Con una cuenta se espera más (el proveedor tarda de 4 a 9 s; el back lo corta a los 12): si no, quien pulsa muy rápido
// pagaría sin ver de quién es.
const PERSON_WAIT_MS = 13_000, BUY_WAIT_MS = 6_000, FIRST_WAIT_MS = 2_500;

export interface PlayerCheckState {
  view: "none" | "checking" | Exclude<Status, "off">;
  info: Info;
  /** Vuelve a preguntar (p. ej. ya corrigió el precio de su Gamepass). */
  recheck: () => void;
  /** Pulsó Comprar y se espera la respuesta: los botones lo muestran. */
  confirming: boolean;
  /** Pulsó Comprar antes de ver qué cuenta es: el recuadro le pide mirarla y pulsar otra vez. */
  look: boolean;
  /** Al pulsar Comprar: termina la comprobación. «ok» = seguir · «bad» = ese ID no sirve · «region» = es de otra región · «look» = existe, pero todavía no
   *  había visto de quién es: que lo mire y pulse otra vez · «stale» = mientras tanto cambió los datos o salió de la
   *  página: no seguir (se llevaría los de antes). */
  confirm: () => Promise<"ok" | "bad" | "region" | "look" | "stale">;
}

/** `product` null = aún no hay nada que comprobar (falta elegir la cantidad, el servidor o el método).
 *  `min`: letras o cifras desde las que se busca solo, mientras escribe.
 *  `person`: lo que se comprueba es una cuenta, así que hay que ver de quién es antes de seguir (un Gamepass, no). */
export function usePlayerCheck({ product, uid, server, min = 5, person = true }: {
  product: string | null; uid: string; server?: string; min?: number; person?: boolean;
}): PlayerCheckState {
  const id = uid.trim();
  const who = `${id}|${server ?? ""}`;
  const key = product && id ? JSON.stringify({ product, uid: id, ...(server ? { server } : {}) }) : null;
  const [results, setResults] = useState<Record<string, Result>>({});
  const [on, setOn] = useState(false); // ya sabemos que este juego se comprueba (hasta entonces no se muestra nada)
  const [confirming, setConfirming] = useState(false);
  const [manual, setManual] = useState<Record<string, true>>({}); // productos que no se entregan solos: no se pregunta más
  const [look, setLook] = useState<string | null>(null); // cuenta que falta mirar
  const seen = useRef(new Set<string>()); // cuentas que ya se le mostraron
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
      const r: Result = !data ? { status: "unavailable" } : !data.enabled ? { status: "off" } : { ...data, status: data.status ?? "unavailable" };
      if (data?.enabled) setOn(true);
      else if (data) setManual((prev) => ({ ...prev, [(JSON.parse(k) as { product: string }).product]: true }));
      setResults((prev) => ({ ...prev, [k]: r }));
      // Lo que no se pudo comprobar, o un Gamepass que puede corregir ahora mismo, se vuelve a preguntar la próxima vez.
      if (r.status === "unavailable" || (r.why && r.why !== "region")) pending.current.delete(k);
      return r;
    });
    pending.current.set(k, run);
    return run;
  }, []);

  const result = key ? results[key] : undefined;
  const skip = !product || !!manual[product];
  useEffect(() => {
    if (!key || skip || result || id.length < min) return;
    const t = setTimeout(() => void ask(key), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [key, skip, id, min, result, ask]);
  const recheck = useCallback(() => {
    if (key) setResults((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key)));
  }, [key]);

  const status = result?.status;
  useEffect(() => { if (status === "valid") seen.current.add(who); }, [status, who]);
  const wait = person ? PERSON_WAIT_MS : on && status !== "unavailable" ? BUY_WAIT_MS : FIRST_WAIT_MS;
  const confirm = useCallback(async () => {
    if (!key || skip) return "ok" as const;
    const known = !person || seen.current.has(who);
    setConfirming(true);
    const r = await Promise.race([ask(key), new Promise<Result>((ok) => setTimeout(() => ok({ status: "unavailable" }), wait))]);
    setConfirming(false);
    if (current.current !== key) return "stale" as const;
    if (r.why === "region") return "region" as const;
    if (r.status === "invalid" || r.status === "format") return "bad" as const;
    if (r.status !== "valid" || known) return "ok" as const;
    setLook(who);
    return "look" as const;
  }, [key, skip, ask, wait, person, who]);

  return {
    view: !key || skip || status === "off" ? "none" : status === "unavailable" ? (on ? "unavailable" : "none")
      : status ?? (on && (confirming || id.length >= min) ? "checking" : "none"),
    info: result ?? {}, look: look === who, recheck, confirming, confirm,
  };
}

/** Aviso junto al botón cuando aún no había visto de quién es la cuenta. */
export const lookNotice = (EN: boolean) => EN ? "Check that this is your account and tap the button again." : "Revisa que esta sea tu cuenta y vuelve a pulsar el botón.";

/** Con el ID va además su servidor o su Zone ID (Mobile Legends): también se le pide revisarlo. */
export type CheckPlace = "server" | "zone";
/** Texto del error al pulsar Comprar con un ID que no sirve. */
export function playerCheckError(EN: boolean, idName: string, place?: CheckPlace, kind: CheckKind = "id"): string {
  if (kind === "pass") return EN ? "Fix your Gamepass before paying: see the message below the link." : "Corrige tu Gamepass antes de pagar: mira el aviso debajo del enlace.";
  if (kind === "roblox") return EN ? "We can't find a Roblox account with that username. Check it before paying." : "No existe una cuenta de Roblox con ese usuario. Revísalo antes de pagar.";
  return EN ? `We can't find a player with that ${idName}. Check it${place ? ` and the ${place === "zone" ? "Zone ID" : "server"}` : ""} before paying.`
    : `No encontramos un jugador con ese ${idName}. Revísalo${place ? `, junto con el ${place === "zone" ? "Zone ID" : "servidor"},` : ""} antes de pagar.`;
}

/** La cuenta es de una región a la que esta recarga no llega (con un ID mal escrito el proveedor también dice esto). */
export const regionError = (EN: boolean, idName: string, place?: CheckPlace) => EN
  ? `This top-up doesn't work for that account: it's on another region, or the ${idName} is wrong. Check it${place === "zone" ? " and the Zone ID" : ""}; if it's right, message us before buying.`
  : `Esta recarga no sirve para esa cuenta: es de otra región o el ${idName} está mal escrito. Revísalo${place === "zone" ? ", junto con el Zone ID" : ""}; si está bien, escríbenos antes de comprar.`;

/** Qué decir cuando el dato está mal escrito. */
const formatError = (EN: boolean, idName: string, kind: CheckKind) => kind === "pass"
  ? (EN ? "That isn't a Gamepass link. Copy it from the pass page: roblox.com/game-pass/…" : "Ese no es el enlace de un Gamepass. Cópialo desde la página del pase: roblox.com/game-pass/…")
  : kind === "roblox"
  ? (EN ? "That isn't a Roblox username: it only has letters and numbers (and one underscore at most), no spaces. Don't use your display name."
        : "Ese no es un usuario de Roblox: solo lleva letras y números (y un guion bajo como mucho), sin espacios. No uses tu nombre para mostrar.")
  : (EN ? `That ${idName} isn't valid: it only has numbers. Copy all of it, as shown in the game.` : `Ese ${idName} no es válido: solo lleva números. Cópialo completo, como aparece en el juego.`);

/** Por qué no se puede comprar ese Gamepass, y qué hacer. */
function passProblem(EN: boolean, { why, now = 0, need = 0 }: Info): React.ReactNode {
  const n = (v: number) => <strong>{robuxNumber(v, EN)} Robux</strong>;
  if (why === "price") return EN ? <>Your Gamepass costs {n(now)} and must cost exactly {n(need)}. Change its price on Roblox.</>
    : <>Tu Gamepass cuesta {n(now)} y debe costar exactamente {n(need)}. Cámbiale el precio en Roblox.</>;
  if (why === "sale") return EN ? "Your Gamepass isn't on sale. Put it on sale on Roblox." : "Tu Gamepass no está a la venta. Ponlo en venta en Roblox.";
  return EN ? "We can't find that Gamepass. Check the link and make sure your experience is public." : "No encontramos ese Gamepass. Revisa el enlace y que tu juego esté público.";
}

const SEARCHING: Record<CheckKind, [string, string]> = {
  id: ["Buscando al jugador…", "Looking up the player…"],
  roblox: ["Buscando tu cuenta de Roblox…", "Looking up your Roblox account…"],
  pass: ["Revisando tu Gamepass…", "Checking your Gamepass…"],
};

export function PlayerCheck({ check, EN, idName, place, kind = "id" }: {
  check: PlayerCheckState; EN: boolean; idName: string; place?: CheckPlace; kind?: CheckKind;
}) {
  const { view: v, info } = check;
  const box = (color: string, icon: React.ReactNode, text: React.ReactNode) => (
    <div className="flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-snug"
      style={{ border: `1px solid ${color}66`, background: `${color}14`, color: "var(--text)" }}>
      <span className="flex-shrink-0 mt-0.5" style={{ color }}>{icon}</span>
      <span className="min-w-0 break-words">{text}</span>
    </div>
  );
  const small = (text: string) => <span className="block text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{text}</span>;
  const again = check.look && <strong className="block mt-1.5">{EN ? "Is it yours? Tap the button again to continue." : "¿Es la tuya? Vuelve a pulsar el botón para continuar."}</strong>;
  const ok = <CheckCircle2 size={17} />;
  return (
    <div aria-live="polite" className="empty:hidden">
      {v === "checking" && box("#64748B", <Loader2 size={17} className="animate-spin" />, SEARCHING[kind][EN ? 1 : 0])}
      {v === "valid" && kind === "pass" && box("#16A34A", ok, <>
        <strong>{EN ? "Your Gamepass is ready." : "Tu Gamepass está listo."}</strong>
        {small(EN ? "Keep it on sale and don't change its price until we buy it." : "Déjalo a la venta y no le cambies el precio hasta que lo compremos.")}
      </>)}
      {v === "valid" && kind === "roblox" && box("#16A34A", info.avatar
        // eslint-disable-next-line @next/next/no-img-element -- foto pequeña que ya sirve Roblox: no hace falta optimizarla
        ? <img src={info.avatar} alt="" width={48} height={48} className="w-12 h-12 rounded-full" style={{ background: "var(--bg)" }} />
        : ok, <>
        {EN ? "Is this your account? " : "¿Es tu cuenta? "}<strong>{info.display || info.name}</strong>
        {info.display && info.display !== info.name ? <span style={{ color: "var(--text-muted)" }}> @{info.name}</span> : null}
        {small(EN ? "If it isn't, fix the username now: Robux sent to another account can't be recovered."
                  : "Si no lo es, corrige el usuario ahora: los Robux enviados a otra cuenta no se pueden recuperar.")}
        {again}
      </>)}
      {v === "valid" && kind === "id" && box("#16A34A", ok, info.name
        ? <>{EN ? "Player found: " : "Jugador encontrado: "}<strong>{info.name}</strong>
            {small(EN ? "If that's not you, fix it now: a top-up sent to another player can't be reversed."
                      : "Si no eres tú, corrígelo ahora: una recarga enviada a otro jugador no se puede devolver.")}{again}</>
        : <>{EN ? "The player exists. Check that it's your account before paying." : "El jugador existe. Revisa que sea tu cuenta antes de pagar."}{again}</>)}
      {v === "invalid" && box("#DC2626", <TriangleAlert size={17} />, kind === "pass" ? <>
        {passProblem(EN, info)}
        <button type="button" onClick={check.recheck} className="block mt-1.5 font-semibold underline underline-offset-2">
          {EN ? "Done, check again" : "Ya lo corregí, revisar otra vez"}
        </button>
      </> : info.why === "region" ? regionError(EN, idName, place) : playerCheckError(EN, idName, place, kind))}
      {v === "format" && box("#DC2626", <TriangleAlert size={17} />, formatError(EN, idName, kind))}
      {v === "unavailable" && box("#D97706", <CircleHelp size={17} />, EN
        ? `We couldn't check this ${idName} right now. You can still buy: double-check it's correct.`
        : `Ahora no pudimos comprobar este ${idName}. Puedes comprar igual: revisa que esté bien escrito.`)}
    </div>
  );
}
