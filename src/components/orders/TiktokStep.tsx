"use client";
import { type FormEvent, type ReactNode, useEffect, useEffectEvent, useId, useRef, useState, useSyncExternalStore } from "react";
import { Check, CircleCheck, Clock, Coins, Download, ExternalLink, Hand, KeyRound, Loader2, Lock, Menu, Moon, QrCode, ScanLine, Send, ShieldAlert, ShieldCheck, Smartphone, TimerOff, TriangleAlert, UserRound, UserX, type LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { insideApp, isIOS } from "@/lib/push";
import { codeStep, TIKTOK_READY_SECONDS, tiktokOtp, type TiktokState, tiktokQrUrl, whyNow } from "@/lib/tiktok";
import type { Tone } from "@/lib/tones";
import { useServiceHours } from "@/lib/useServiceHours";
import { CopyLink } from "./OrderExtras";
import StepCard, { OffHoursLine, TAGS, TextLink, whenOpen } from "./StepCard";
import { clockText, markWent, missedIt, opensApp, qrPng, secondsLeft, stageOf, stepNow, type TiktokRead, wentFor } from "./tiktokQr";

const ticking = (cb: () => void) => { const id = setInterval(cb, 500); return () => clearInterval(id); };
const still = () => () => {};
/** Celular o tableta: TikTok está en este mismo aparato. Con un ratón, lo escanea con el celular. */
const onTouch = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** El paso que se ve ahora mismo (solo vuelve a dibujar cuando cambia); null = el pedido no está en ese paso. */
export function useTiktokStep(t: TiktokRead | null): TiktokState["step"] | null {
  const now = () => (t ? stepNow(t) : null);
  return useSyncExternalStore(t?.left ? ticking : still, now, now);
}

/** Que la pantalla no se apague mientras espera, aprueba o escribe el código (si el celular lo permite). */
function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null, off = false;
    const free = () => { lock?.release().catch(() => {}); lock = null; };
    // Al salir de la página el celular lo suelta: se vuelve a pedir al regresar.
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      try { lock = await navigator.wakeLock.request("screen"); if (off) free(); } catch { /* batería baja */ }
    };
    void ask();
    document.addEventListener("visibilitychange", ask);
    return () => { off = true; document.removeEventListener("visibilitychange", ask); free(); };
  }, [on]);
}

/**
 * El QR de ese paso (0 = ninguno): se pide una vez y, si falla la señal, se reintenta. Su enlace abre una sesión en su cuenta:
 * se vuelve imagen al llegar y no se guarda en el navegador. En un celular va además en el botón «Aprobar en TikTok» (`link`),
 * que se quita al vencer; en una computadora no se escribe en la página.
 */
function useQr(base: string, id: number, onGone: () => void) {
  const [qr, setQr] = useState<{ file: File; src: string; link: string } | null>(null);
  const [trouble, setTrouble] = useState<"" | "slow" | "bad">("");
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    if (!id) return;
    const cut = new AbortController();
    let src = "";
    (async () => {
      for (let tries = 1; !cut.signal.aborted; tries++) {
        const { data, status } = await api<{ id: number; url: string; look?: string }>(`${base}/tiktok/qr`, { signal: cut.signal, cache: "no-store", timeoutMs: 10_000 });
        if (cut.signal.aborted) return;
        if (status === 410) { gone(); return; }
        // Si ya hay otro más nuevo, el chat trae su número enseguida y se pide de nuevo.
        if (data?.id === id) {
          // Uno que no se puede dibujar no mejora por reintentar: se le dice.
          try {
            const url = tiktokQrUrl(data.url);
            if (!url) throw new Error("QR");
            if (onTouch() && !opensApp(url)) markWent(id); // sin botón no se sabe si lo aprobó: al vencer se le pregunta
            const file = new File([qrPng(url, data.look)], "qr-tiktok.png", { type: "image/png" });
            src = URL.createObjectURL(file);
            setQr({ file, src, link: onTouch() && opensApp(url) ? url : "" });
          } catch { setTrouble("bad"); }
          return;
        }
        setTrouble("slow");
        await new Promise((r) => setTimeout(r, Math.min(4000, tries * 800)));
      }
    })();
    return () => { cut.abort(); URL.revokeObjectURL(src); setQr(null); setTrouble(""); };
  }, [base, id]);
  return { qr, trouble };
}

/** Salió a TikTok con el botón de ese paso. `stuck`: lo tocó y la app no se abrió. */
function useWent(id: number) {
  const [went, setWent] = useState(0), [stuck, setStuck] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!id) return;
    const see = () => {
      if (document.visibilityState === "hidden") clearTimeout(timer.current); // se abrió
      else if (wentFor(id)) { setWent(id); setStuck(0); }
    };
    document.addEventListener("visibilitychange", see);
    return () => { document.removeEventListener("visibilitychange", see); clearTimeout(timer.current); };
  }, [id]);
  return {
    went: id > 0 && (went === id || wentFor(id)), stuck: id > 0 && stuck === id,
    /** No se cambia nada de la página hasta después: si el enlace se mueve justo al tocarlo, el celular no lo sigue. */
    leave: () => { markWent(id); clearTimeout(timer.current); timer.current = setTimeout(() => { if (document.visibilityState === "visible") { setWent(id); setStuck(id); } }, 2500); },
  };
}

/** true cuando ya pasaron esos segundos en el paso `id`. */
function useAfter(id: number, seconds: number) {
  const [done, setDone] = useState(0);
  useEffect(() => { const t = setTimeout(() => setDone(id), seconds * 1000); return () => clearTimeout(t); }, [id, seconds]);
  return done === id;
}

/**
 * Monedas de TikTok, tras verificar el pago: el cliente avisa que está listo, aprueba desde su app (en el celular, con un botón;
 * en la computadora, con un QR) y, si TikTok le manda un código, lo escribe aquí. Nunca su contraseña (lib/tiktok.ts).
 * Un solo botón verde a la vez y siempre las mismas tres paradas arriba, para que no se pierda.
 */
export default function TiktokStep({ EN, base, token, state, step, onState, onSay, unsent = [], onWrongUser, children }: {
  EN: boolean; base: string; token: string; state: TiktokRead;
  /** El paso que se ve (useTiktokStep). */
  step: TiktokState["step"];
  /** Lo que contestó el servidor, sin esperar a la siguiente lectura del chat. */
  onState: (t: TiktokState | null) => void;
  /** Le escribe al equipo por él en el chat (nunca un código). */
  onSay: (text: string) => void;
  /** Lo que le escribió al equipo y no llegó a salir: no se le dice que ya avisamos. */
  unsent?: string[];
  /** Escribió mal su usuario: lo dice en el chat. */
  onWrongUser: () => void;
  /** Mientras cargamos: activar los avisos. */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), inside = useRef(false);
  const [opened] = useState(`${state.id}${step}`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; id: number; late?: boolean } | null>(null);
  const [said, setSaid] = useState(""), [fixing, setFixing] = useState(0);
  const hours = useServiceHours(), closed = hours?.open === false;
  const touch = onTouch();
  const qrId = step === "qr" ? state.id : 0;
  const { qr, trouble } = useQr(base, qrId, () => onState({ ...state, step: "expired" }));
  const { went, stuck, leave } = useWent(step === "qr" || step === "expired" ? state.id : 0);
  const aWhile = useAfter(state.id, 60);
  useAwake((step === "waiting" && !closed) || step === "qr" || step === "approved" || codeStep(step));
  // El botón o la casilla que tenía el foco desaparece al cambiar de paso: que el lector de pantalla no vuelva al principio.
  useEffect(() => { if (inside.current && document.activeElement === document.body) box.current?.focus({ preventScroll: true }); }, [state.id, step, fixing, said]);

  async function send(body: { action: "ready" | "ok" } | { action: "code"; otp: string }) {
    if (busy) return false;
    setBusy(true); setError(null);
    const { data, error: why, code, status } = await api<{ success: boolean; tiktok: TiktokState | null }>(`${base}/tiktok`, { method: "POST", body: JSON.stringify({ ...body, id: state.id || undefined }) });
    setBusy(false);
    if (!data?.success) { setError({ text: (!EN && why) || (code === "CODE_LATE" ? "That code arrived too late and we didn't save it. Check here what's next."
      : status === 429 ? "Too many tries in a row. Wait a few minutes or message us in the chat." : status === 503 ? "We can't receive your code right now. Let us know in the chat." : EN ? "It couldn't be sent. Try again." : "No se pudo enviar. Inténtalo de nuevo."), id: state.id, late: code === "CODE_LATE" }); return false; }
    onState(data.tiktok);
    return true;
  }
  const act = (action: "ready" | "ok") => void send({ action });

  const at = state.user ? `@${state.user}` : "";
  const who = at ? <strong className="font-semibold text-ink [overflow-wrap:anywhere]" translate="no">{at}</strong> : EN ? "your account" : "tu cuenta";
  const turn = EN ? TAGS.turn.en : TAGS.turn.es, wait = EN ? TAGS.wait.en : TAGS.wait.es, stay = EN ? "Wait right here" : "Espera aquí";
  // Un código que llegó tarde: lo que dice vale también para el paso que haya ahora.
  const err = error && (error.id === state.id || (error.late && !codeStep(step))) && <p role="alert" className="text-[13px] font-semibold text-danger">{error.text}</p>;
  const button = (action: "ready" | "ok", label: string, Icon: LucideIcon, color = "btn-success") => (
    <button type="button" onClick={() => act(action)} disabled={busy} className={`btn w-full ${color}`}>
      {busy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <Icon size={17} aria-hidden />} {label}
    </button>
  );
  const YES = EN ? "I approved it" : "Ya aprobé", READY = EN ? "I'm ready" : "Estoy listo", MORE = EN ? "Get another" : "Pedir otro";
  const done = (color?: string) => button("ok", YES, CircleCheck, color);
  const doneLink = <TextLink onClick={() => act("ok")} disabled={busy}>{YES}</TextLink>;
  const again = <TextLink onClick={() => act("ready")} disabled={busy}>{MORE}</TextLink>;
  /** Un aviso al equipo de un toque; al tocarlo dice que ya se envió (o que no salió, y se toca otra vez). */
  const tell = (label: string, text: string, then: string) => {
    const tried = said === `${state.id}${label}`, failed = tried && unsent.includes(text);
    if (tried && !failed) return <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-ok"><Check size={16} aria-hidden /> {then}</p>;
    return <>
      {failed && <p role="alert" className="text-[13px] font-semibold text-danger">{EN ? "It wasn't sent. Tap again:" : "No se envió. Tócalo otra vez:"}</p>}
      <TextLink onClick={() => { setSaid(`${state.id}${label}`); onSay(text); }}>{label}</TextLink>
    </>;
  };
  const account = at && (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-line bg-sunken px-3 py-2">
      <span className="flex min-w-0 items-center gap-2 text-sm text-muted"><UserRound size={17} aria-hidden className="flex-shrink-0 text-subtle" /> <span className="min-w-0">{EN ? "Your account:" : "Tu cuenta:"} {who}</span></span>
      <button type="button" onClick={onWrongUser} className="-my-1.5 min-h-11 text-[13px] font-semibold text-primary underline underline-offset-4 lg:min-h-9">{EN ? "Not yours? Fix it" : "¿No es la tuya? Corrígelo"}</button>
    </div>
  );
  /** TikTok aprueba con la cuenta que esté puesta en su app. */
  const wrong = step === "again" && state.why === "account";
  const check = at && <p className="text-[13px] leading-snug text-muted">{wrong ? (EN ? <>On TikTok, tap <b className="text-ink">Profile</b>, then the name of the account, and choose {who}.</> : <>En TikTok, toca <b className="text-ink">Perfil</b>, luego el nombre de la cuenta, y elige {who}.</>) : EN ? <>On TikTok, tap <b className="text-ink">Profile</b> and check it says {who}. If it&apos;s another account, tap its name and switch.</> : <>En TikTok, toca <b className="text-ink">Perfil</b> y revisa que diga {who}. Si es otra cuenta, toca su nombre y cámbiate.</>}</p>;
  const off = <>
    <OffHoursLine EN={EN} />
    {closed && <p className="text-[13px] leading-snug text-muted">{EN ? "Tap the button once we're open: someone has to be here to take care of you." : "Toca el botón cuando estemos atendiendo: tiene que haber alguien para atenderte."}</p>}
  </>;
  const app = <InsideApp token={token} EN={EN} />;
  const locked = <p className="flex items-center gap-2 text-[13px] leading-snug text-muted"><Lock size={15} aria-hidden className="flex-shrink-0 text-subtle" /> {EN ? "We'll never ask for your password." : "Nunca te pediremos tu contraseña."}</p>;
  const slot = (text: string) => <p role="status" className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-line-strong px-3 py-2.5 text-center text-sm font-semibold text-muted"><Loader2 size={18} aria-hidden className="flex-shrink-0 animate-spin text-primary" /> {text}</p>;

  const card = ((): { icon: LucideIcon; tone: Tone; tag: string; title: string; text?: ReactNode; body?: ReactNode } => {
    switch (step) {
      // Cerrados, quizá nadie lo vea y su aviso vence en 15 minutos: no se le tiene mirando la pantalla.
      case "waiting": return closed ? {
        icon: Moon, tone: "violet", tag: EN ? "We're closed right now" : "Estamos fuera de horario",
        title: EN ? "We've told our team, but they may not see it right now" : "Avisamos al equipo, pero puede que nadie lo vea ahora",
        text: EN ? `If someone does, this page will show you how to approve. If nothing shows up, come back ${whenOpen(hours.next, true)} (Peru time) and tap “I'm ready” again.`
          : `Si alguien lo ve, aquí te saldrá cómo aprobar. Si no sale nada, vuelve ${whenOpen(hours.next, false)} (hora de\u00a0Perú) y toca «Estoy listo» otra vez.`,
      } : {
        icon: Clock, tone: "primary", tag: stay, title: EN ? "We've told our team" : "Ya avisamos al equipo",
        text: EN ? "A person sends it to you, so it can take a few minutes. Don't leave this page." : "Te lo manda una persona: puede tardar unos minutos. No salgas de esta página.",
        body: <>
          {slot(touch ? (EN ? "The button to approve will show up here" : "Aquí saldrá el botón para aprobar") : EN ? "The QR to approve will show up here" : "Aquí saldrá el QR para aprobar")}
          <Slow state={state} EN={EN} />
        </>,
      };
      case "qr": {
        const phone = touch && (!qr || !!qr.link) && trouble !== "bad"; // en el celular, un botón; si su enlace no abre la app, el QR
        const more = qr && (
          <details open={stuck || undefined} className="rounded-xl border border-line px-3 py-2.5">
            <summary className="cursor-pointer text-sm font-semibold text-ink">{stuck ? (EN ? "Approve with the QR" : "Aprobar con el QR") : went ? (EN ? "TikTok didn't open" : "No se abrió TikTok") : EN ? "Is TikTok on another phone?" : "¿TikTok está en otro celular?"}</summary>
            <div className="mt-3 flex flex-col gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen hecha en el navegador (blob) */}
              <img src={qr.src} alt={EN ? "QR code to approve on TikTok" : "Código QR para aprobar en TikTok"} className="mx-auto w-full max-w-[220px] rounded-xl border border-line bg-white p-1 [image-rendering:pixelated]" />
              <QrSteps EN={EN} ios={isIOS()} save={<SaveQr file={qr.file} src={qr.src} EN={EN} />} />
              {again}
            </div>
          </details>
        );
        if (phone) return {
          icon: Smartphone, tone: stuck ? "warn" : "ok", tag: turn, title: stuck ? (EN ? "TikTok didn't open" : "No se abrió TikTok") : went ? (EN ? "How did it go on TikTok?" : "¿Cómo te fue en TikTok?") : EN ? "You can approve now" : "Ya puedes aprobar",
          text: stuck ? (EN ? "Try the button again or use the QR below." : "Prueba el botón otra vez o usa el QR de abajo.")
            : went ? (EN ? "If you accepted, or if TikTok opened and didn't ask you anything, tap “I approved it”." : "Si aceptaste, o si TikTok se abrió y no te preguntó nada, toca «Ya aprobé».")
            : EN ? <>It lets us into {who} to load your coins.</> : <>Nos dejas entrar a {who} para cargar tus monedas.</>,
          body: !qr ? slot(trouble ? (EN ? "It didn't load. Trying again…" : "No cargó. Lo intentamos otra vez…") : EN ? "Loading your button…" : "Cargando tu botón…") : <>
            {went && !stuck && done()}
            <OpenTiktok link={qr.link} again={went && !stuck} EN={EN} onGo={leave} />
            <div className="text-center"><Countdown state={state} EN={EN} /></div>
            {(!went || stuck) && doneLink}
            {app}
            {more}
            {err}
            {!went && <Safe EN={EN} />}
          </>,
        };
        return {
          icon: QrCode, tone: "ok", tag: turn, title: touch ? (EN ? "Save your QR and open it from TikTok" : "Guarda tu QR y ábrelo desde TikTok") : EN ? "Scan this QR with your phone" : "Escanea este QR con tu celular",
          text: EN ? <>It lets us into {who} to load your coins.</> : <>Nos dejas entrar a {who} para cargar tus monedas.</>,
          body: <>
            <div className="flex flex-col items-center gap-2">
              {/* Siempre negro sobre blanco: con los colores del tema oscuro no se puede escanear. */}
              <span className={`flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-line bg-white p-1 text-[#333] ${touch ? "max-w-[200px]" : "max-w-[290px]"}`}>
                {qr
                  // eslint-disable-next-line @next/next/no-img-element -- imagen hecha en el navegador (blob)
                  ? <img src={qr.src} alt={EN ? "QR code to approve on TikTok" : "Código QR para aprobar en TikTok"} className="h-full w-full [image-rendering:pixelated]" />
                  : trouble === "bad" ? <span role="alert" className="px-6 text-center text-sm font-semibold">{EN ? "We couldn't show this QR. Tap “Get another” or message us in the chat." : "No pudimos mostrar este QR. Toca «Pedir otro» o escríbenos por el chat."}</span>
                  : <span role="status" className="flex flex-col items-center gap-2 px-4 text-center text-sm"><Loader2 size={26} aria-hidden className="animate-spin" /> {trouble ? (EN ? "It didn't load. Trying again…" : "No cargó. Lo intentamos otra vez…") : (EN ? "Loading your QR…" : "Cargando tu QR…")}</span>}
              </span>
              <Countdown state={state} EN={EN} />
            </div>
            <QrSteps EN={EN} ios={isIOS()} save={<SaveQr file={qr?.file ?? null} src={qr?.src ?? ""} EN={EN} />} />
            {done()}
            {again}
            {err}
            <Safe EN={EN} />
          </>,
        };
      }
      // Pudo aprobar justo al vencer: pedir otro lo haría empezar de nuevo sin necesidad. En la computadora no se sabe si lo escaneó.
      case "expired": return {
        icon: TimerOff, tone: "warn", tag: turn, title: went || !touch ? (EN ? "Time's up. Did you get to approve it?" : "Se acabó el tiempo. ¿Llegaste a aprobar?") : EN ? "Time's up" : "Se acabó el tiempo",
        text: went || !touch ? (EN ? "If you accepted, or if TikTok opened and didn't ask you anything, tap “I approved it”." : "Si aceptaste, o si TikTok se abrió y no te preguntó nada, toca «Ya aprobé».")
          : closed ? (EN ? "It lasts less than 2 minutes. No problem: get another once we're open." : "Dura menos de 2 minutos. No pasa nada: pide otro cuando estemos atendiendo.")
          : EN ? "It lasts less than 2 minutes. No problem: get another and stay on this page." : "Dura menos de 2 minutos. No pasa nada: pide otro y quédate en esta página.",
        body: <>
          {/* Si ya aprobó, tiene que decirlo ahora aunque estemos cerrados: el equipo tiene su cuenta abierta. */}
          {!went && touch ? off : closed && <p className="text-[13px] leading-snug text-muted">{EN ? `If you didn't get to approve, get another ${whenOpen(hours.next, true)} (Peru time): we're closed right now.` : `Si no llegaste a aprobar, pide otro ${whenOpen(hours.next, false)} (hora de\u00a0Perú): ahora estamos fuera de horario.`}</p>}
          {went || !touch ? <>{done()}{button("ready", EN ? "No, get another" : "No, pedir otro", QrCode, "btn-secondary")}</>
            : <>{button("ready", MORE, Smartphone, closed ? "btn-secondary" : "btn-success")}{doneLink}</>}
          {err}
        </>,
      };
      case "approved": return {
        icon: Clock, tone: "primary", tag: stay, title: EN ? "We're checking it" : "Lo estamos comprobando",
        text: EN ? <>Stay on this page. If TikTok sends you a <b className="text-ink">code</b>, keep it: this page will show you where to type it.</> : <>Quédate en esta página. Si TikTok te manda un <b className="text-ink">código</b>, guárdalo: aquí te saldrá dónde escribirlo.</>,
        body: <>
          {tell(EN ? "I got a code" : "Me llegó un código", EN ? "TikTok sent me a code. Where do I type it?" : "TikTok me mandó un código. ¿Dónde lo escribo?", EN ? "Done, we told the team: the box will show up here" : "Listo, ya avisamos: la casilla te saldrá aquí")}
          {aWhile && <TextLink onClick={() => act("ready")} disabled={busy}>{EN ? "Didn't work? Get another" : "¿No funcionó? Pedir otro"}</TextLink>}
          {err}
        </>,
      };
      case "code_sent": if (fixing !== state.id) { const late = !secondsLeft(state); return {
        icon: late ? TimerOff : KeyRound, tone: "primary", tag: stay, title: late ? (EN ? "Your code expired" : "Tu código se venció") : EN ? "We got your code" : "Recibimos tu código",
        text: late ? (EN ? "We've deleted it. Stay on this page: if we need another one, we'll ask you here." : "Ya lo borramos. Quédate en esta página: si hace falta otro, te lo pedimos aquí.")
          : EN ? "We're entering it on TikTok. Stay here for a moment: if it doesn't work, we'll ask you for another one." : "Lo estamos poniendo en TikTok. Quédate aquí un momento: si no funciona, te pedimos otro.",
        body: <><TextLink onClick={() => setFixing(state.id)}>{late ? (EN ? "Did you get another code? Type it" : "¿Te llegó otro código? Escríbelo") : EN ? "Typed it wrong? Fix it" : "¿Lo escribiste mal? Corrígelo"}</TextLink>{err}</>,
      }; }
      // Lo corrige: la misma casilla.
      // falls through
      case "code": { const mail = state.via === "email", bad = step === "code" && state.bad; return {
        icon: KeyRound, tone: bad ? "warn" : "ok", tag: turn, title: step === "code_sent" ? (EN ? "Type the code again" : "Escribe el código otra vez") : bad ? (EN ? "That code didn't work" : "Ese código no funcionó") : EN ? "TikTok sent you a code" : "TikTok te mandó un código",
        text: <>
          {state.inside && !bad && (EN ? "We're already in your account and TikTok wants a code to continue. " : "Ya estamos en tu cuenta y TikTok pide un código para seguir. ")}
          {mail ? (EN ? <>Check the <b className="text-ink">email</b> of your account {who}. Look in Spam too.</> : <>Mira el <b className="text-ink">correo</b> de tu cuenta {who}. Revisa también Spam.</>)
            : EN ? <>Check the <b className="text-ink">text messages</b> on the phone number of your account {who}.</> : <>Mira los <b className="text-ink">mensajes de texto</b> del celular de tu cuenta {who}.</>}
          {bad && (EN ? " Type the latest one you got." : " Escribe el último que te llegó.")}
        </>,
        body: <>
          <CodeForm key={state.id} EN={EN} mail={mail} busy={busy} onTyped={() => setError(null)} onSend={(otp) => send({ action: "code", otp })} onBad={() => setError({ id: state.id, text: EN ? "That doesn't look like a TikTok code. Type only the code from the message, not your password." : "Eso no parece un código de TikTok. Escribe solo el código del mensaje, no tu contraseña." })} error={err} />
          {step === "code" && tell(EN ? "I didn't get it" : "No me llegó",
            EN ? `I didn't get the TikTok code on my ${mail ? "email. Can it go to my phone?" : "phone. Can it go to my email?"}` : `No me llegó el código de TikTok a mi ${mail ? "correo. ¿Puede ser a mi celular?" : "celular. ¿Puede ser a mi correo?"}`,
            EN ? "Done, we told the team" : "Listo, ya avisamos al equipo")}
          <Notice>{EN ? <>TikTok tells you not to share it: that&apos;s why it only goes in this box, never in the chat or on WhatsApp. It&apos;s used once and deleted. <b>Is the message about changing your password, email or phone number?</b> Don&apos;t type it and tell us.</>
            : <>TikTok te dice que no lo compartas: por eso va solo en esta casilla, nunca en el chat ni por WhatsApp. Se usa una vez y se borra. <b>¿El mensaje habla de cambiar tu contraseña, correo o número?</b> No lo escribas y avísanos.</>}</Notice>
        </>,
      }; }
      case "open": { const lost = whyNow(state, step) === "code"; return { // se cerró la casilla sin su código, y ya estábamos dentro
        icon: Coins, tone: "ok", tag: lost ? stay : wait, title: EN ? "We're in: we're loading your coins" : "Ya entramos: estamos cargando tus monedas",
        text: EN ? "We'll let you know here and by email. Don't close the session from TikTok: we close it when we finish." : "Te avisamos aquí y por correo. No cierres la sesión desde TikTok: la cerramos nosotros al terminar.",
        body: <>
          {lost ? <>
            <Notice>{EN ? "Time ran out for the code and the box closed. If TikTok still asks for it, we'll open it here again." : "Se pasó el tiempo del código y la casilla se cerró. Si TikTok lo sigue pidiendo, te la abrimos otra vez aquí."}</Notice>
            {tell(EN ? "I have the code" : "Ya tengo el código", EN ? "I have the TikTok code now. Can you open the box again?" : "Ya tengo el código de TikTok. ¿Me abren otra vez la casilla?", EN ? "Done, we told the team" : "Listo, ya avisamos al equipo")}
          </> : <p className="text-[13px] leading-snug text-muted">{EN ? "Leave this page open for a few minutes, in case TikTok asks for a code." : "Deja esta página abierta unos minutos, por si TikTok pide un código."}</p>}
          {children}
          {err}
        </>,
      }; }
      default: { const missed = missedIt(step, state), why = step === "again" ? whyNow(state, step) : undefined, other = why === "account"; return {
        icon: other ? UserX : Smartphone, tone: other ? "warn" : "ok", tag: turn,
        title: other ? (EN ? "A different account was opened" : "Se abrió otra cuenta")
          : why === "code" ? (EN ? "Time's up for the code" : "Se pasó el tiempo del código")
          : missed ? (EN ? "15 minutes went by and we couldn't get to you" : "Pasaron 15 minutos y no alcanzamos a atenderte")
          : step === "again" ? (EN ? "You need to approve again" : "Hay que aprobar otra vez") : (EN ? "One step left: approve on TikTok" : "Falta un paso: aprobar en TikTok"),
        text: other ? (EN ? <>You need to approve with {who}. Switch accounts and tap “I&apos;m ready”.</> : <>Tienes que aprobar con {who}. Cámbiate de cuenta y toca «Estoy listo».</>)
          : why === "code" ? (EN ? "No problem. Keep the phone or email of your account at hand and tap “I'm ready”: we'll start again." : "No pasa nada. Ten a la mano el celular o el correo de tu cuenta y toca «Estoy listo»: empezamos otra vez.")
          : missed ? (EN ? "Tap “I'm ready” again whenever you can." : "Toca «Estoy listo» otra vez cuando puedas.")
          : step === "again" ? (EN ? "We need you to approve once more to load your coins. Tap “I'm ready” and we'll continue." : "Necesitamos que apruebes una vez más para cargar tus monedas. Toca «Estoy listo» y seguimos.")
          : EN ? "From your app you let us in, and we load your coins." : "Desde tu app nos dejas entrar y cargamos tus monedas.",
        body: <>
          {account}
          {check}
          {off}
          {app}
          {button("ready", READY, CircleCheck, closed ? "btn-secondary" : "btn-success")}
          {!closed && <p className="text-[13px] leading-snug text-muted">{touch ? (EN ? "Tap it when you have TikTok at hand. The button to approve will show up here." : "Tócalo cuando tengas TikTok a la mano. Aquí mismo te saldrá el botón para aprobar.") : EN ? "Tap it when you have your phone at hand. The QR to approve will show up here." : "Tócalo cuando tengas tu celular a la mano. Aquí mismo te saldrá el QR para aprobar."}</p>}
          {err}
          {locked}
        </>,
      }; }
    }
  })();

  return (
    <div ref={box} tabIndex={-1} onFocus={() => { inside.current = true; }} onBlur={(e) => { if (e.relatedTarget) inside.current = !!box.current?.contains(e.relatedTarget); }} className="rounded-[var(--radius-card)] outline-none">
      <p role="status" className="sr-only">{opened === `${state.id}${step}` && !stuck ? "" : card.title}</p>
      <StepCard icon={card.icon} tone={card.tone} tag={card.tag} title={card.title} text={card.text} top={<Stages now={stageOf(step, state)} EN={EN} />}>{card.body}</StepCard>
    </div>
  );
}

const STAGE_ICONS = [Hand, Smartphone, Coins];
/** Quién hace qué, y por dónde va: siempre en el mismo sitio. Sin números: arriba ya hay un «Paso 3 de 4», que es el del pedido. */
export function Stages({ now, EN }: { now: 0 | 1 | 2; EN: boolean }) {
  const list = EN ? ["You tell us", "You approve", "We load"] : ["Tú avisas", "Tú apruebas", "Cargamos"];
  return (
    <ol aria-label={EN ? "Steps on TikTok" : "Pasos con TikTok"} className="mb-4 grid grid-cols-3 border-b border-line pb-3.5">
      {list.map((label, i) => {
        const done = i < now, here = i === now, Icon = done ? Check : STAGE_ICONS[i];
        return (
          <li key={label} aria-current={here ? "step" : undefined} className={`relative flex flex-col items-center gap-1.5 text-center text-[13px] leading-tight ${here ? "font-bold text-ink" : done ? "text-muted" : "text-subtle"}`}>
            {i > 0 && <span aria-hidden className={`absolute right-[calc(50%+1.25rem)] top-[15px] h-0.5 w-[calc(100%-2.5rem)] rounded-full ${i <= now ? "bg-ok" : "bg-line-strong"}`} />}
            <span aria-hidden className={`flex h-8 w-8 items-center justify-center rounded-full ${here ? "bg-primary text-on-primary" : done ? "bg-ok-soft text-ok" : "border border-line-strong bg-card"}`}><Icon size={17} /></span>
            <span>{label}{done && <span className="sr-only"> {EN ? "(done)" : "(hecho)"}</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Abrió su pedido dentro de Instagram, Facebook u otra app: desde ahí a veces TikTok no se abre. No bloquea nada. */
export function InsideApp({ token, EN }: { token: string; EN: boolean }) {
  const name = typeof navigator === "undefined" ? null : insideApp();
  if (!name) return null;
  const browser = isIOS() ? "Safari" : "Chrome", where = name === "app" ? (EN ? "another app" : "otra app") : name;
  return (
    <div className="space-y-2 rounded-xl bg-warn-soft px-3 py-2.5 text-[13px] leading-snug text-ink">
      <p className="flex items-start gap-2"><TriangleAlert size={16} aria-hidden className="mt-px flex-shrink-0 text-warn" />
        <span>{EN ? <><b>Open this page in {browser}.</b> You&apos;re viewing it inside {where}, and TikTok may not open from there. Tap the three dots at the top and choose “Open in browser”, or copy the link and paste it in {browser}.</>
          : <><b>Abre esta página en {browser}.</b> La estás viendo dentro de {where} y desde ahí puede que TikTok no se abra. Toca los tres puntos de arriba y elige «Abrir en el navegador», o copia el enlace y pégalo en {browser}.</>}</span></p>
      <CopyLink token={token} EN={EN} />
    </div>
  );
}

/** La casilla del código. Vive solo aquí: no se guarda en el navegador, y al pedirle otro empieza vacía. Sin límite de largo: si pega
 *  el mensaje entero de TikTok, se saca el código. */
function CodeForm({ EN, mail, busy, error, onTyped, onSend, onBad }: { EN: boolean; mail: boolean; busy: boolean; error: ReactNode; onTyped: () => void; onSend: (otp: string) => Promise<boolean>; onBad: () => void }) {
  const id = useId(), field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const otp = tiktokOtp(text);
    if (otp) void onSend(otp); else { onBad(); field.current?.focus(); }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-2.5">
      <label htmlFor={id} className="field-label !mb-1.5">{EN ? "TikTok code" : "Código de TikTok"}</label>
      <input ref={field} id={id} value={text} onChange={(e) => { setText(e.target.value); onTyped(); }} type="text" inputMode={mail ? "text" : "numeric"} autoComplete="one-time-code" autoCapitalize="characters" autoCorrect="off" spellCheck={false} translate="no"
        aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-e` : undefined} className="field !text-center !text-[22px] !font-bold tracking-[0.2em]" />
      <div id={`${id}-e`} className="empty:hidden">{error}</div>
      <button type="submit" disabled={busy || !text.trim()} className="btn btn-success w-full">{busy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <Send size={17} aria-hidden />} {EN ? "Send code" : "Enviar código"}</button>
    </form>
  );
}

/** Pasan los minutos y no sale nada: se le dice que seguimos ahí. */
function Slow({ state, EN }: { state: TiktokRead; EN: boolean }) {
  const now = () => TIKTOK_READY_SECONDS - secondsLeft(state) > 180, slow = useSyncExternalStore(ticking, now, now);
  return <p role="status" className="text-[13px] leading-snug text-muted">{slow ? (EN ? "We're taking a bit longer. Stay here: if we can't get to you, this page will tell you." : "Estamos demorando un poco. Sigue aquí: si no alcanzamos a atenderte, esta página te lo dirá.") : EN ? "Leave your screen on: once it shows up, it lasts less than 2 minutes." : "Deja la pantalla encendida: cuando salga, dura menos de 2 minutos."}</p>;
}

/** Un toque y se abre su app para aprobar: el QR es un enlace, y en su mismo celular no hace falta escanearlo. Tiene que ser un
 *  enlace normal que toca él, en la misma pestaña: con JavaScript o una redirección el celular abre el navegador. No se escribe
 *  la dirección ni se ofrece copiarla. `again`: ya fue y volvió. */
export function OpenTiktok({ link, again, EN, onGo }: { link: string; again: boolean; EN: boolean; onGo?: () => void }) {
  return <>
    <a href={link} rel="noopener noreferrer" onClick={onGo} className={`btn w-full ${again ? "btn-secondary" : "btn-success"}`}><ExternalLink size={17} aria-hidden /> {again ? (EN ? "Open TikTok again" : "Abrir TikTok otra vez") : EN ? "Approve on TikTok" : "Aprobar en TikTok"}</a>
    {!again && <p className="text-[13px] leading-snug text-muted">{EN ? "Your TikTok opens. If it asks you, accept, and then come back here." : "Se abre tu TikTok. Si te pregunta, acepta, y después vuelve aquí."}</p>}
  </>;
}

/** Guardar el QR en las fotos. En iPhone lo descargado va a «Archivos», que el escáner de TikTok no abre: ahí va por el menú de compartir. */
function SaveQr({ file, src, EN }: { file: File | null; src: string; EN: boolean }) {
  const [said, setSaid] = useState<"" | "ok" | "bad">("");
  async function save() {
    if (!file) return;
    if (isIOS()) {
      try {
        if (!navigator.canShare?.({ files: [file] })) throw new Error("share");
        await navigator.share({ files: [file] });
        setSaid("ok");
      } catch (e) { if (!(e instanceof Error && e.name === "AbortError")) setSaid("bad"); } // AbortError: cerró el menú
      return;
    }
    const a = document.createElement("a");
    a.href = src;
    a.download = file.name;
    a.click();
    setSaid("ok");
  }
  return (
    <div>
      <button type="button" onClick={save} disabled={!file} className="btn btn-primary w-full"><Download size={17} aria-hidden /> {EN ? "Save the QR image" : "Guardar imagen del QR"}</button>
      <p role="status" className={`mt-1.5 text-[13px] font-semibold leading-snug empty:hidden ${said === "bad" ? "text-warn" : "text-ok"}`}>
        {said === "ok" ? (EN ? "If it's saved already, open TikTok." : "Si ya se guardó, abre TikTok.")
          : said === "bad" ? (EN ? "This browser can't save it. Take a screenshot of the QR: it works too." : "Este navegador no la puede guardar. Haz una captura de pantalla del QR: también sirve.") : ""}
      </p>
    </div>
  );
}

/** Lo que le queda al QR. No se lee en voz alta cada segundo: solo al empezar los últimos 30. */
function Countdown({ state, EN }: { state: TiktokRead; EN: boolean }) {
  const now = () => secondsLeft(state), left = useSyncExternalStore(ticking, now, now), last = left <= 30;
  return (
    <>
      <p role="timer" className={`text-[15px] font-bold tabular-nums ${last ? "text-danger" : "text-ink"}`}>{EN ? "Expires in" : "Vence en"} {clockText(left)}</p>
      <span role="status" className="sr-only">{last ? (EN ? "Less than 30 seconds left." : "Quedan menos de 30 segundos.") : ""}</span>
    </>
  );
}

/** Cómo aprobarlo con el QR a la vista: apuntándole con el celular o, si TikTok está en este mismo, con la imagen guardada. */
export function QrSteps({ EN, ios, save }: { EN: boolean; ios: boolean; save?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {/* Con un ratón está en la computadora: solo le sirve escanearlo con el celular. */}
      <div className="space-y-2 pointer-fine:hidden">
        <h3 className="text-sm font-bold text-ink">{EN ? "On this same phone" : "En este mismo celular"}</h3>
        {save}
        <Steps list={EN
          ? [`Tap “Save the QR image”${ios ? " and choose “Save Image”" : ""}. A screenshot works too.`, <>On TikTok: <Scanner EN={EN} /> → Gallery.</>, "Pick the image, accept, and come back here."]
          : [`Toca «Guardar imagen del QR»${ios ? " y elige «Guardar imagen»" : ""}. También sirve una captura de pantalla.`, <>En TikTok: <Scanner EN={EN} /> → Galería.</>, "Elige la imagen, acepta y vuelve aquí."]} />
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-ink pointer-fine:sr-only">{EN ? "From another phone" : "Desde otro celular"}</h3>
        <Steps list={EN
          ? ["Point your phone's camera at the QR and open the link.", "If TikTok asks you, accept.", "Come back here and tap “I approved it”."]
          : ["Apunta al QR con la cámara de tu celular y abre el enlace.", "Si TikTok te pregunta, acepta.", "Vuelve aquí y toca «Ya aprobé»."]} />
        <p className="text-[13px] leading-snug text-muted">{EN ? <>Camera won&apos;t read it? On TikTok: <Scanner EN={EN} />.</> : <>¿La cámara no lo lee? En TikTok: <Scanner EN={EN} />.</>}</p>
      </div>
    </div>
  );
}

/** Dónde está el escáner de TikTok (probado en iPhone, dic 2026). */
function Scanner({ EN }: { EN: boolean }) {
  const icon = "mx-0.5 inline align-[-3px] text-ink";
  return EN ? <>Profile → <Menu size={15} aria-hidden className={icon} /> (three lines) → your QR code → <ScanLine size={15} aria-hidden className={icon} /> scan</>
    : <>Perfil → <Menu size={15} aria-hidden className={icon} /> (tres rayitas) → Tu código QR → <ScanLine size={15} aria-hidden className={icon} /> escanear</>;
}

function Steps({ list }: { list: ReactNode[] }) {
  return (
    <ol className="space-y-2 text-[13px] leading-relaxed text-ink">
      {list.map((s, i) => (
        <li key={i} className="flex gap-2.5">
          <span aria-hidden className="mt-px flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">{i + 1}</span>
          <span className="min-w-0">{s}</span>
        </li>
      ))}
    </ol>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="flex items-start gap-2 rounded-xl bg-warn-soft px-3 py-2 text-[13px] leading-snug text-ink"><ShieldAlert size={16} aria-hidden className="mt-px flex-shrink-0 text-warn" /><span>{children}</span></p>;
}
const Safe = ({ EN }: { EN: boolean }) => <Notice>{EN ? "Approve only from this page. We never send you links to approve on WhatsApp, social media or email." : "Aprueba solo desde esta página. Nunca te mandamos enlaces para aprobar por WhatsApp, redes ni correo."}</Notice>;

/** Al entregar: el equipo ya cerró la sesión, y él puede comprobarlo. */
export function SessionCheck({ EN }: { EN: boolean }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-sunken px-3 py-2 text-[13px] leading-relaxed text-ink">
      <ShieldCheck size={16} aria-hidden className="mt-0.5 flex-shrink-0 text-ok" />
      <span>{EN ? "We closed the session we opened. You can check it on TikTok: Profile → three lines → Settings and privacy → Security & permissions → Manage devices. If you see one you don't recognize, remove it. The names may vary a little."
        : "Ya cerramos la sesión que abrimos. Compruébalo en TikTok: Perfil → tres rayitas → Ajustes y privacidad → Seguridad y permisos → Administrar dispositivos. Si ves uno que no reconoces, quítalo. Los nombres pueden variar un poco."}</span>
    </p>
  );
}
