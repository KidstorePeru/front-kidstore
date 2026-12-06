"use client";
// Panel → Guía rápida (dic 2026): cómo se atiende un pedido, qué significa cada estado y las reglas
// de la casa. Pensada para cualquier administrador nuevo: sin términos técnicos.
import type { ReactNode } from "react";
import {
  BadgeCheck, Ban, CheckCircle, Clock, Eye, KeyRound, MessageCircle, Receipt, RotateCcw, ShieldCheck,
  Star, ToggleRight, Truck, XCircle,
} from "lucide-react";

const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16 };

const STEPS: { icon: ReactNode; color: string; title: string; body: ReactNode }[] = [
  {
    icon: <Receipt size={18} />, color: "#C084FC", title: "1. Llega el pedido con su captura",
    body: <>Suena un aviso y aparece en <b>Inicio</b> como <b>Pago por verificar</b>. Abre el chat del pedido: ahí ves la captura del pago.</>,
  },
  {
    icon: <ShieldCheck size={18} />, color: "#22C55E", title: "2. Revisa el pago y confirma",
    body: <>Mira en tu Yape/Plin/banco que el <b>monto</b>, la <b>fecha</b> y el <b>n.º de operación</b> coincidan. Si todo está bien pulsa <b>Confirmar pago</b>. Si no, <b>Rechazar</b> y elige el motivo (el cliente lo verá).</>,
  },
  {
    icon: <KeyRound size={18} />, color: "#60A5FA", title: "3. Haz la entrega",
    body: <>Al confirmar, el cliente recibe un mensaje automático con lo que debe hacer. Si el juego necesita entrar a su cuenta, él la envía con el <b>botón seguro</b> del chat (cifrado). Si es por UID, ID, grupo o código, ya tienes el dato en la cabecera del chat.</>,
  },
  {
    icon: <Truck size={18} />, color: "#22C55E", title: "4. Marca «Entregado»",
    body: <>Cuando termines, pulsa <b>Marcar entregado</b>. Si puedes, adjunta una captura de la entrega: el cliente la ve y puede usarla en su reseña.</>,
  },
  {
    icon: <Star size={18} />, color: "#F59E0B", title: "5. Reseña",
    body: <>El cliente confirma que lo recibió y puede dejar una reseña. Llega a <b>Reseñas</b> para que la publiques u ocultes.</>,
  },
];

const STATES: { color: string; icon: ReactNode; label: string; help: string }[] = [
  { color: "#C084FC", icon: <Receipt size={13} />,     label: "Pago por verificar",    help: "El cliente subió la captura. Te toca revisarla." },
  { color: "#F59E0B", icon: <Clock size={13} />,       label: "Esperando pago",        help: "Pedido por WhatsApp: aún no envía su comprobante. Escríbele." },
  { color: "#60A5FA", icon: <RotateCcw size={13} />,   label: "Pagado · por entregar", help: "Pago confirmado. Haz la entrega." },
  { color: "#22C55E", icon: <CheckCircle size={13} />, label: "Entregado",             help: "Listo. El chat se cierra solo a las 48 h o cuando el cliente confirma." },
  { color: "#F87171", icon: <XCircle size={13} />,     label: "Pago rechazado",        help: "El pago no era válido. Si luego envía uno correcto, puedes confirmarlo." },
  { color: "#EF4444", icon: <Ban size={13} />,         label: "Cancelado",             help: "Pedido anulado." },
];

const RULES: { ok: boolean; text: ReactNode }[] = [
  { ok: true,  text: <>Pide el acceso a la cuenta <b>solo</b> con el botón seguro del chat. Se borra al terminar.</> },
  { ok: false, text: <>Nunca pidas contraseñas por WhatsApp ni las copies a otro lado.</> },
  { ok: true,  text: <>Si llega un código de verificación, usa la respuesta rápida <b>«Pedir código»</b> en el chat.</> },
  { ok: true,  text: <>Avisa al cliente con <b>«No inicies sesión»</b> mientras estás dentro de su cuenta.</> },
  { ok: false, text: <>No confirmes un pago sin ver el dinero en la cuenta: una captura se puede editar.</> },
  { ok: true,  text: <>Publica reseñas buenas y malas si son reales. Oculta solo insultos o datos personales.</> },
];

export default function AdminGuide() {
  return (
    <div className="space-y-6 max-w-5xl">
      <section className="rounded-2xl p-5" style={card}>
        <h2 className="text-lg font-black text-white">Cómo se atiende un pedido</h2>
        <p className="text-[13px] mt-1" style={{ color: "rgba(255,255,255,0.65)" }}>
          Todo se hace desde el <b className="text-white">chat del pedido</b>. Los botones de arriba del chat cambian según el paso.
        </p>
        <ol className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.title} className="rounded-xl p-4 flex gap-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${s.color}22`, color: s.color }}>{s.icon}</span>
              <div className="text-[13px] leading-relaxed [&_b]:text-white" style={{ color: "rgba(255,255,255,0.7)" }}>
                <p className="font-bold text-white mb-0.5">{s.title}</p>
                {s.body}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl p-5" style={card}>
        <h2 className="text-lg font-black text-white">Qué significa cada estado</h2>
        <ul className="mt-3 grid gap-2 md:grid-cols-2">
          {STATES.map((s) => (
            <li key={s.label} className="flex items-start gap-3 rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}>
              <span className="inline-flex items-center gap-1 text-[12px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                style={{ color: s.color, background: `${s.color}1c`, border: `1px solid ${s.color}55` }}>{s.icon} {s.label}</span>
              <span className="text-[13px]" style={{ color: "rgba(255,255,255,0.7)" }}>{s.help}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl p-5" style={card}>
          <h2 className="text-lg font-black text-white">Reglas de la casa</h2>
          <ul className="mt-3 space-y-2">
            {RULES.map((r, i) => (
              <li key={i} className="flex items-start gap-2.5 text-[13px] leading-relaxed [&_b]:text-white" style={{ color: "rgba(255,255,255,0.72)" }}>
                {r.ok
                  ? <BadgeCheck size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#22C55E" }} />
                  : <Ban size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#F87171" }} />}
                <span>{r.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl p-5 space-y-3 text-[13px] leading-relaxed [&_b]:text-white" style={{ ...card, color: "rgba(255,255,255,0.72)" }}>
          <h2 className="text-lg font-black text-white">Las demás secciones</h2>
          <p className="flex gap-2.5"><MessageCircle size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#4ADE80" }} />
            <span><b>Chats:</b> todos los pedidos con captura. Los que tienen número verde tienen mensajes sin leer.</span></p>
          <p className="flex gap-2.5"><Clock size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#F59E0B" }} />
            <span><b>Pedidos:</b> lista completa con buscador. Los pedidos por WhatsApp (sin captura) se atienden con el botón verde de WhatsApp.</span></p>
          <p className="flex gap-2.5"><ToggleRight size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#C084FC" }} />
            <span><b>Cobro con captura:</b> elige qué juegos piden la captura del pago y se atienden por chat. Apagado, ese juego vuelve a WhatsApp.</span></p>
          <p className="flex gap-2.5"><Eye size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#60A5FA" }} />
            <span><b>Qué se muestra:</b> oculta un juego, una pestaña o un producto sin borrarlo (por ejemplo, si se agotó).</span></p>
        </section>
      </div>
    </div>
  );
}
