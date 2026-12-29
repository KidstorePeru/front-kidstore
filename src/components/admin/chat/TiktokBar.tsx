"use client";
// Monedas de TikTok con el pago confirmado: en qué paso va el QR y los botones que tocan ahora.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Coins, Hourglass, KeyRound, Loader2, LogIn, Mail, MessageCircle, PackageCheck, QrCode, RotateCw, Smartphone, UserX, type LucideIcon } from "lucide-react";
import { codeStep, whyNow } from "@/lib/tiktok";
import { CopyButton, ErrorLine } from "./bits";
import { clock, leftNow, stepNow, type TiktokLive, type TiktokStep } from "./tiktok";
import { readTiktokOtp } from "./tiktokSend";
import { type TiktokDesk, useNow } from "./useTiktok";

/** El código que escribió: se pide al llegar a ese paso y se borra de aquí al cambiar o vencer. */
function useCode(dbId: string, id: number) {
  const [got, setGot] = useState<{ id: number; otp: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let off = false;
    (async () => {
      for (let tries = 1; !off; tries++) {
        const r = await readTiktokOtp(dbId);
        if (off || ("gone" in r && r.gone)) return;
        if ("otp" in r) { if (r.id === id) setGot(r); return; }
        await new Promise((ok) => setTimeout(ok, Math.min(4000, tries * 800))); // sin señal: se intenta otra vez
      }
    })();
    return () => { off = true; setGot(null); };
  }, [dbId, id]);
  return got?.id === id ? got.otp : null;
}

export function TiktokBar({ dbId, t, wrote, sent, late: tooLate, online, desk, busy, onQr, onOther, onWrite, onDeliver }: {
  dbId: string;
  t: TiktokLive;
  /** Ya se le escribió después de que venció su «Estoy listo»: le toca a él. */
  wrote?: boolean;
  /** Ya se le mandó un QR en este intento: pudo aprobarlo y tocar «Pedir otro», y tu ventana de TikTok sigue pidiendo el código. */
  sent?: boolean;
  /** Pasaron 15 minutos desde su «Estoy listo»: el servidor ya no acepta otro QR. */
  late?: boolean;
  /** Tiene abierta la página de su pedido. */
  online: boolean;
  desk: TiktokDesk; busy: boolean; onQr: () => void; onDeliver: () => void;
  /** Se abrió una cuenta que no es la del pedido: pregunta y pide otro QR. */
  onOther: () => Promise<void>;
  /** Deja escrito en la caja uno de los atajos (quickReplies.ts). */
  onWrite: (id: string) => void;
}) {
  const now = useNow(t.until != null), real = stepNow(t, now), step = real === "late" && wrote ? "start" : real, left = clock(leftNow(t, now));
  const box = useRef<HTMLElement>(null);
  const alive = t.until != null && t.until > now, code = useCode(dbId, step === "code_sent" && alive ? t.id : 0), typing = codeStep(step);
  const who = t.user ? <b className="break-words text-ink [overflow-wrap:anywhere]" translate="no">@{t.user}</b> : "la del pedido";
  // El botón pulsado desaparece al cambiar de paso: el foco se queda en la barra.
  const keep = async (work: Promise<unknown>) => { await work; if (!document.activeElement || document.activeElement === document.body) box.current?.focus({ preventScroll: true }); };
  const button = (label: ReactNode, Icon: LucideIcon, run: () => void, kind = "btn-secondary", doing = false) => (
    <button type="button" disabled={busy || !!desk.busy} onClick={run} className={`btn ${kind} btn-sm min-h-11 max-sm:flex-auto lg:min-h-10`}>
      {doing ? <Loader2 size={17} aria-hidden className="flex-shrink-0 animate-spin" /> : <Icon size={17} aria-hidden className="flex-shrink-0" />} <span>{label}</span>
    </button>
  );
  const askCode = (via: "phone" | "email") => void keep(desk.askCode(via));
  // Primero se mira el @: cargadas en otra cuenta, las monedas ya no se pueden quitar. Si ya se había entrado, ya se miró.
  // Mientras escribe el código le toca a él: aquí nada resalta.
  const kind = step === "code" ? "btn-secondary" : "btn-primary";
  const whose = typing && t.inside ? button("Funcionó: sigo recargando", Coins, () => void keep(desk.move("open")), kind, desk.busy === "open") : <>
    {button("Se abrió otra cuenta", UserX, () => void keep(onOther()))}
    {button(t.user ? <>{typing ? "Entró: es" : "Sí, es"} <span translate="no">@{t.user}</span></> : typing ? "Entró: es la del pedido" : "Sí, es la del pedido", LogIn, () => void keep(desk.move("open")), kind, desk.busy === "open")}
  </>;
  const view: Record<TiktokStep, { title: string; text: ReactNode; time?: string; soft?: boolean; Icon?: LucideIcon; buttons?: ReactNode }> = {
    start: { soft: true, title: "Esperando a que toque «Estoy listo»", text: "Le sale en la página de su pedido. Apenas lo toque, te avisamos." },
    late: { title: "Se le pasó el tiempo: escríbele", text: "Tocó «Estoy listo» hace más de 15 minutos y no le llegó un QR. Pídele que lo toque otra vez cuando puedas atenderlo.",
      buttons: button("Escribirle", MessageCircle, () => onWrite("tt-late"), "btn-primary") },
    again: whyNow(t, step) === "code" ? { soft: true, title: "No escribió el código a tiempo", text: "Pasaron 10 minutos. Escríbele para saber si le llegó. Cuando toque «Estoy listo», mándale otro QR.",
        buttons: button("Escribirle", MessageCircle, () => onWrite("tt-again")) }
      : { soft: true, title: "Esperando a que toque «Estoy listo» otra vez", text: t.why === "account" ? <>Se abrió otra cuenta: ya le dijimos en su página que se cambie a {who}. Apenas lo toque, te avisamos.</> : "Ya le dijimos en su página que tiene que aprobar otra vez. Apenas lo toque, te avisamos." },
    waiting: { title: "¡Está listo! Espera el QR", time: left, text: online ? <>Está en su página. En tu ventana de TikTok: clic derecho en el QR → <b className="text-ink">Copiar imagen</b>, y aquí <b className="text-ink">Ctrl + V</b>: sale solo.</> : "Ahora no está en la página de su pedido: si el QR llega y no lo ve, se vence.",
      buttons: button("Enviar QR", QrCode, onQr, "btn-primary") },
    qr: { title: "Ya le salió para aprobar", time: left, text: <>Mira tu ventana de TikTok. Cuando se abra una cuenta, revisa su @ antes de seguir: ¿es {who}?</>,
      buttons: whose },
    expired: { soft: true, title: "El QR se venció", text: <>¿Se abrió una cuenta en tu ventana? Mira si es {who} y dilo aquí. Si no, {tooLate ? "espera a que pida otro: ya pasaron 15 minutos desde su «Estoy listo»." : "espera a que pida otro o mándale uno nuevo si sigue en la página."}</>,
      buttons: <>{!tooLate && button("Mandar otro QR", RotateCw, onQr)}{whose}</> },
    approved: { title: "Dice que ya aprobó", text: <>Mira el @ en tu ventana de TikTok antes de seguir: ¿se abrió la cuenta {who}?</>,
      buttons: <>{button("No se abrió nada: pedirle otro QR", RotateCw, () => void keep(desk.move("again")), undefined, desk.busy === "again")}{whose}</> },
    code: { soft: true, Icon: KeyRound, title: "Esperando su código", time: left,
      text: <>TikTok se lo mandó a su {t.via === "email" ? "correo" : "celular"}. {t.bad ? "Le dijimos que el anterior no sirvió y que escriba el último. " : "Le salió una casilla en la página de su pedido. "}{online ? "Apenas lo escriba, te sale aquí." : "Ahora no está en su página: escríbele por WhatsApp si demora."}</>,
      buttons: whose },
    code_sent: { Icon: KeyRound, title: code ? "Pon este código en tu ventana de TikTok" : alive ? "Ya mandó el código" : "El código ya se borró", time: alive ? left : undefined,
      text: code ? <>
        <span className="my-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {/* Separado solo a la vista: al seleccionarlo o copiarlo va junto. */}
          <b className="select-all font-mono text-[26px] font-bold leading-none tracking-[0.12em] text-ink" translate="no" aria-label={code.split("").join(" ")}>{(code.length === 6 ? [code.slice(0, 3), code.slice(3)] : [code]).map((part, i) => <span key={i} className={i ? "ml-2" : ""}>{part}</span>)}</b>
          <CopyButton text={code} what="el código" label="Copiar código" className="min-h-11 lg:min-h-10" />
        </span>
        No marques «Confiar en este dispositivo». Si TikTok te pide su contraseña, no se la pidas: pulsa Más → «Pedirle otro QR».
      </> : alive ? "Cargando el código…" : "Se borra solo a los 5 minutos. Si no llegaste a usarlo, pídele otro.",
      buttons: <>{button(alive ? "No sirvió: pedirle otro código" : "Pedirle otro código", RotateCw, () => askCode(t.via ?? "phone"), alive ? undefined : "btn-primary", desk.busy === "code")}{whose}</> },
    open: { title: "Carga sus monedas", text: <>{whyNow(t, step) === "code" && <b className="block text-ink">No escribió el código a tiempo. Si TikTok lo sigue pidiendo, vuelve a pedírselo aquí abajo.</b>}Recarga solo a {who} y no toques nada más. Al terminar: <b className="text-ink">1)</b> captura el @ y el saldo (pégala aquí con Ctrl + V), <b className="text-ink">2)</b> quita tu tarjeta, <b className="text-ink">3)</b> cierra la sesión, <b className="text-ink">4)</b> márcalo entregado.</>,
      buttons: button("Marcar entregado", PackageCheck, onDeliver, "btn-success") },
  };
  const { title, text, time, soft, buttons, Icon = soft ? Hourglass : step === "open" ? Coins : QrCode } = view[step];
  // A algunas cuentas TikTok les manda un código: un toque, y al cliente le sale dónde escribirlo.
  const asks = step === "code" ? { text: "¿TikTok se lo mandó a otro lado?", to: [t.via === "email" ? "phone" as const : "email" as const] }
    : ["qr", "expired", "approved", "open"].includes(step) || (step === "waiting" && sent) ? { text: "¿Tu ventana de TikTok pide un código? Mira a dónde lo mandó:", to: ["phone" as const, "email" as const] } : null;
  return (
    <section ref={box} tabIndex={-1} aria-label="Monedas de TikTok" className={`flex flex-shrink-0 flex-wrap items-center gap-x-3 gap-y-2.5 border-b border-line px-3 py-2.5 text-[13px] outline-none lg:px-4 ${soft ? "bg-sunken" : step === "open" ? "bg-ok-soft" : "bg-warn-soft"}`}>
      <Icon size={18} aria-hidden className={`flex-shrink-0 max-sm:hidden ${soft ? "text-subtle" : step === "open" ? "text-ok" : "text-warn"}`} />
      <div className="min-w-[200px] flex-1 leading-snug text-muted">
        <p className="flex flex-wrap items-baseline gap-x-2"><b role="status" className="text-ink">{title}</b>{time && <span className="font-semibold tabular-nums">quedan {time}</span>}</p>
        <div>{text}</div>
      </div>
      {buttons && <div className="flex flex-wrap gap-2 max-sm:w-full">{buttons}</div>}
      {asks && <div className="flex w-full flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-line pt-2 text-muted">
        <KeyRound size={15} aria-hidden className="flex-shrink-0 text-subtle max-sm:hidden" /><span className="max-sm:w-full">{asks.text}</span>
        {asks.to.map((via) => <Fragment key={via}>{button(via === "email" ? "Su correo" : "Su celular", via === "email" ? Mail : Smartphone, () => askCode(via), undefined, desk.busy === "code")}</Fragment>)}
      </div>}
      {desk.error && <div className="w-full"><ErrorLine>{desk.error.text}</ErrorLine></div>}
    </section>
  );
}
