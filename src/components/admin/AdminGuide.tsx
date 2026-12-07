"use client";
// Panel → Guía rápida (dic 2026): cómo se atiende un pedido, qué significa cada estado y las reglas
// de la casa. Pensada para cualquier administrador nuevo: sin términos técnicos.
import type { ReactNode } from "react";
import {
  BadgeCheck, Ban, Bell, CheckCircle, Clock, Eye, Gift, Hash, KeyRound, MessageCircle, Receipt, RotateCcw, ShieldCheck,
  Smartphone, Star, Ticket, ToggleRight, Truck, XCircle,
} from "lucide-react";

const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 16 };

const STEPS: { icon: ReactNode; color: string; title: string; body: ReactNode }[] = [
  {
    icon: <Receipt size={18} />, color: "#C084FC", title: "1. Llega el pedido con su captura",
    body: <>Te llega un aviso al celular o a la PC y aparece en <b>Inicio</b> como <b>Pago por verificar</b>. Toca el aviso (o abre el chat del pedido): ahí ves la captura del pago.</>,
  },
  {
    icon: <ShieldCheck size={18} />, color: "#22C55E", title: "2. Revisa el pago y confirma",
    body: <>Mira en tu Yape/Plin/banco que el <b>monto</b>, la <b>fecha</b> y el <b>n.º de operación</b> coincidan. Si todo está bien pulsa <b>Confirmar pago</b>. Si no, <b>Rechazar</b> y elige el motivo (el cliente lo verá).</>,
  },
  {
    icon: <KeyRound size={18} />, color: "#60A5FA", title: "3. Haz la entrega",
    body: <>Al confirmar, el cliente recibe un mensaje automático con lo que debe hacer. Si el juego necesita entrar a su cuenta, él la envía con el <b>botón seguro</b> del chat (cifrado). Si es por UID, ID o grupo, ya tienes el dato en la cabecera del chat. Los regalos y los códigos van distinto: mira <b>«Según el producto»</b> abajo.</>,
  },
  {
    icon: <Truck size={18} />, color: "#22C55E", title: "4. Marca «Entregado»",
    body: <>Cuando termines, pulsa <b>Marcar entregado</b> en el chat. Si puedes, adjunta una captura de la entrega: el cliente la ve y puede ponerla en su reseña pública, así que <b>que no se vean correos ni datos</b> de su cuenta.</>,
  },
  {
    icon: <Star size={18} />, color: "#F59E0B", title: "5. Reseña",
    body: <>El cliente confirma que lo recibió y deja su reseña. Si aceptó publicarla, <b>sale sola en la web</b> (buena o mala). Solo las que podrían tener insultos o datos personales esperan en <b>Reseñas</b> a que las revises.</>,
  },
];

// Cómo se entrega cada tipo de producto (el chat ya muestra las respuestas rápidas que tocan).
const KINDS: { icon: ReactNode; color: string; title: string; body: ReactNode }[] = [
  {
    icon: <KeyRound size={17} />, color: "#60A5FA", title: "Entrando a su cuenta",
    body: <>Pavos, paquetes, Club y la mayoría de juegos. El cliente envía el acceso con el <b>botón seguro</b> del chat. Si llega un código de verificación, usa <b>«Pedir código»</b>; mientras estás dentro, <b>«No inicies sesión»</b>.</>,
  },
  {
    icon: <Hash size={17} />, color: "#A78BFA", title: "Por UID, ID o grupo",
    body: <>No hace falta contraseña: el dato está en la cabecera del chat. Haz la recarga y marca Entregado.</>,
  },
  {
    icon: <Gift size={17} />, color: "#F472B6", title: "Regalos de Fortnite (pases y «Regalos de la tienda»)",
    body: <>No se necesita contraseña. El cliente agrega como amigo a uno de nuestros bots (<b>KIDSTORE0001</b> al <b>KIDSTORE0020</b>) y Epic exige <b>48 h de amistad</b> antes de poder regalar. Si aún no te agregó, usa <b>«Agrega un bot»</b>; si ya lo hizo, <b>«Ya nos agregaste»</b>. Cuando se cumplan las 48 h envía el regalo y marca Entregado.</>,
  },
  {
    icon: <Ticket size={17} />, color: "#FBBF24", title: "Con código (prueba de Discord Nitro)",
    body: <>Primero <b>pega el código en el chat y envíalo</b>; después pulsa <b>Marcar entregado</b>. El mensaje automático de entrega le dice al cliente que su código está en el chat.</>,
  },
];

const STATES: { color: string; icon: ReactNode; label: string; help: string }[] = [
  { color: "#C084FC", icon: <Receipt size={13} />,     label: "Pago por verificar",    help: "El cliente subió la captura. Te toca revisarla." },
  { color: "#F59E0B", icon: <Clock size={13} />,       label: "Esperando pago",        help: "Pedido por WhatsApp: aún no envía su comprobante. Escríbele. Pasadas 48 h deja de contar como pendiente en Inicio." },
  { color: "#60A5FA", icon: <RotateCcw size={13} />,   label: "Pagado · por entregar", help: "Pago confirmado. Haz la entrega." },
  { color: "#22C55E", icon: <CheckCircle size={13} />, label: "Entregado",             help: "Listo. El chat se cierra solo a las 48 h o cuando el cliente confirma." },
  { color: "#F87171", icon: <XCircle size={13} />,     label: "Pago rechazado",        help: "El pago no era válido. Si luego envía uno correcto, puedes confirmarlo." },
  { color: "#EF4444", icon: <Ban size={13} />,         label: "Cancelado",             help: "Pedido anulado. Al cancelar puedes escribir un motivo (opcional) que el cliente verá." },
];

const RULES: { ok: boolean; text: ReactNode }[] = [
  { ok: true,  text: <>Pide el acceso a la cuenta <b>solo</b> con el botón seguro del chat. Se borra al terminar.</> },
  { ok: false, text: <>Nunca pidas contraseñas por WhatsApp ni las copies a otro lado.</> },
  { ok: true,  text: <>Si llega un código de verificación, usa la respuesta rápida <b>«Pedir código»</b> en el chat.</> },
  { ok: true,  text: <>Avisa al cliente con <b>«No inicies sesión»</b> mientras estás dentro de su cuenta.</> },
  { ok: false, text: <>No confirmes un pago sin ver el dinero en la cuenta: una captura se puede editar.</> },
  { ok: true,  text: <>Las reseñas buenas y malas se publican solas. Quita de la web solo las que tengan insultos o datos personales; a una mala, respóndele resolviendo el problema por el chat.</> },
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
        <h2 className="text-lg font-black text-white">Según el producto</h2>
        <p className="text-[13px] mt-1" style={{ color: "rgba(255,255,255,0.65)" }}>
          El paso 3 cambia según lo que compró. El chat te muestra las respuestas rápidas que tocan.
        </p>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {KINDS.map((k) => (
            <li key={k.title} className="rounded-xl p-4 flex gap-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${k.color}22`, color: k.color }}>{k.icon}</span>
              <div className="text-[13px] leading-relaxed [&_b]:text-white" style={{ color: "rgba(255,255,255,0.7)" }}>
                <p className="font-bold text-white mb-0.5">{k.title}</p>
                {k.body}
              </div>
            </li>
          ))}
        </ul>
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

      <section className="rounded-2xl p-5 text-[13px] leading-relaxed [&_b]:text-white" style={{ ...card, color: "rgba(255,255,255,0.72)" }}>
        <h2 className="text-lg font-black text-white flex items-center gap-2"><Bell size={18} style={{ color: "#F59E0B" }} /> Avisos en tu celular o PC</h2>
        <p className="mt-1">Actívalos en cada dispositivo que uses con el botón <b>Activar avisos</b> (arriba a la derecha). Te avisan al instante, aunque el panel esté cerrado, de:
          pedidos nuevos, pagos por verificar, mensajes de clientes, accesos recibidos, clientes con un problema y reseñas para revisar o de 1–2 estrellas.
          Al tocar el aviso se abre el chat de ese pedido; los avisos de reseñas abren <b>Reseñas</b> y los de pedidos por WhatsApp (sin captura) abren <b>Pedidos</b>. Usa <b>Enviar aviso de prueba</b> para comprobarlo.</p>
        <ul className="mt-3 grid gap-2 md:grid-cols-3">
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>PC (Chrome o Edge):</b> pulsa Activar avisos y elige «Permitir».</li>
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>Android (Chrome):</b> abre el panel, pulsa Activar avisos y «Permitir». Funciona con el celular bloqueado.</li>
          <li className="rounded-xl px-3 py-2.5 flex gap-2" style={{ background: "rgba(255,255,255,0.03)" }}><Smartphone size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#60A5FA" }} />
            <span><b>iPhone:</b> en Safari, Compartir → «Añadir a pantalla de inicio». Abre el panel desde ese ícono y activa los avisos (iOS 16.4 o más).</span></li>
        </ul>
        <p className="mt-3">El cliente también recibe avisos (si los activa en la página de su pedido) cuando confirmas el pago, le escribes o entregas; si no, le llega un correo.</p>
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
