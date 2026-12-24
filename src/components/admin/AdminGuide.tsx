"use client";
// Panel → Guía rápida (dic 2026): cómo se atiende un pedido, qué significa cada estado y las reglas
// de la casa. Pensada para cualquier administrador nuevo: sin términos técnicos.
import type { ReactNode } from "react";
import { AtSign,
  BadgeCheck, Ban, Bell, CheckCircle, Clock, Eye, Gift, Hash, ImageIcon, Keyboard, KeyRound, Link2, MessageCircle, Receipt, RotateCcw,
  ShieldCheck, Smartphone, Star, Ticket, ToggleRight, Truck, Undo2, Users, XCircle, Zap, BookMarked,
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
    body: <>Al confirmar, el cliente recibe un mensaje automático con lo que debe hacer. Si el juego necesita entrar a su cuenta, él la envía con el <b>botón seguro</b> del chat (cifrado). Si es por UID, ID o grupo, el dato está en <b>«Datos del pedido»</b> (en la PC, a la derecha del chat), con la <b>imagen de cada producto</b>. Los regalos y los códigos van distinto: mira <b>«Según el producto»</b> abajo.</>,
  },
  {
    icon: <Truck size={18} />, color: "#22C55E", title: "4. Marca «Entregado»",
    body: <>Cuando termines, pulsa <b>Marcar entregado</b> en el chat. Puedes adjuntar <b>hasta 6 capturas</b> de la entrega: elígelas, <b>pégalas con Ctrl+V</b> o arrástralas a la ventana. El cliente las ve y la primera puede ir en su reseña pública, así que <b>que no se vean correos ni datos</b> de su cuenta.</>,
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
    body: <>Pavos, paquetes, Club vía Xbox y la mayoría de juegos. El cliente envía el acceso con el <b>botón seguro</b> del chat. Si llega un código de verificación, usa el atajo <b>«Pedir código»</b> (ya dice de dónde llega: Epic, Riot, HoYoverse…); mientras estás dentro, <b>«No inicies sesión»</b>. En Wild Rift la cuenta debe ser de <b>LAN o LAS</b>; los pedidos <b>«Región Ucrania»</b> se compran en grivnas desde la PC, en su cuenta con esa región.</>,
  },
  {
    icon: <Ticket size={17} />, color: "#34D399", title: "Club de Fortnite Global: con código o con su cuenta",
    body: <>Al comprarlo el cliente <b>no da datos</b>. Cuando confirmas el pago, elige en su chat: <b>«Lo activo yo mismo»</b> o <b>«Actívenlo ustedes»</b> (te llega un aviso y el chat lo dice arriba).
      Si eligió el código, pulsa <b>«🎟️ Código del Club»</b> y pega el código de kidstoreperu.net (solo el código, el enlace o el mensaje completo; también puedes pegarlo directo en la caja del chat).
      Le llega con botones para <b>copiarlo y canjearlo</b>. Luego <b>Marcar entregado</b> (la captura es opcional). Si eligió que lo actives tú, es como «Entrando a su cuenta».
      En <b>Inicio</b> verás <b>«Códigos del Club por enviar»</b> y en la lista de chats la etiqueta <b>«🎟️ Código»</b>.</>,
  },
  {
    icon: <Hash size={17} />, color: "#A78BFA", title: "Por UID o ID de jugador",
    body: <>Marvel Rivals, Honor of Kings, Free Fire, Blood Strike, Stumble Guys y Wuthering Waves «por UID»; en Mobile Legends, el ID y además el <b>Zone ID</b>. No hace falta contraseña: el dato está en «Datos del pedido». Si dudas, usa <b>«Confirma tu UID»</b>. Haz la recarga y marca Entregado.</>,
  },
  {
    icon: <Zap size={17} />, color: "#93C5FD", title: "Recargas que se entregan solas",
    body: <>En los juegos encendidos en <b>Entregas automáticas</b>, al pulsar <b>Confirmar pago</b> la recarga se compra sola con el saldo de EyadStore; cuando llega (normalmente en pocos minutos), el pedido pasa a <b>Entregado</b> y se le avisa al cliente. Por eso, <b>confirma solo si ya viste el dinero</b> y mira antes <b>a qué ID irá</b> (sale en el pedido y al confirmar): si el cliente te dio otro por el chat, pulsa primero <b>Corregir el ID</b>.
      <br /><br />El pedido muestra cómo va. Si dice <b>«No se compró»</b> o <b>«Falló»</b>, ahí está el motivo (ID que no existe, sin saldo, precio que subió…): si fue el ID, pulsa <b>Corregir el ID</b>; si no, resuélvelo y pulsa <b>Reintentar</b>, o haz la recarga a mano y marca el pedido Entregado (<b>si ya la hiciste a mano, no pulses Reintentar</b>: se compraría otra vez). Si dice que EyadStore <b>rechazó la conexión</b>, escríbele a su soporte con el código que sale ahí; con <b>«Probar permiso de compra»</b>, en Entregas automáticas, ves si nos sigue bloqueando sin gastar nada. Si el pedido tiene varias recargas y haces una a mano, márcala con <b>Ya la hice a mano</b> para que no se compre otra vez; si era lo último que faltaba, el pedido pasa solo a Entregado. Si dice <b>«Anulada»</b>, cambiaste el pedido antes de que se comprara: si todavía falta, pulsa <b>Comprar ahora</b>. Si dice <b>«Recargando…»</b>, <b>espera</b>: si la haces a mano, el cliente la recibe dos veces. Para detener todo: <b>Pausar todo</b>.</>,
  },
  {
    icon: <AtSign size={17} />, color: "#FBBF24", title: "Robux con solo el usuario de Roblox",
    body: <>Es la opción principal de Roblox: se envían a su usuario y no hace falta contraseña. Con Roblox encendido en <b>Entregas automáticas</b> se compran solos. Su cuenta debe ser de <b>18 años o más</b> y tener activada la <b>verificación en dos pasos</b> (el cliente lo confirma antes de pagar). Se venden de <b>10 a 5.000 Robux</b>.
      <br /><br />Si dice <b>«Falló»</b>, no se cobró: Roblox pudo no aceptar esa cuenta. Usa <b>Corregir el usuario</b> si estaba mal, u ofrécele cargarlos entrando a su cuenta (atajo <b>«Ofrecer Vía Cuenta»</b>): si acepta, pulsa <b>Pasar a Vía Cuenta</b> en el pedido, y al cliente le sale el botón seguro para enviarte su acceso. Por cuenta solo hay 80, 500, 1.000, 2.000, 5.000 y 10.000: si compró otra cantidad, acuerda antes cuántos recibirá. Si no acepta, devuélvele el dinero. Los Robux enviados a otra cuenta no se pueden recuperar.</>,
  },
  {
    icon: <Users size={17} />, color: "#34D399", title: "Robux desde el grupo de Roblox",
    body: <>Se envían desde nuestro grupo a su usuario: debe llevar <b>al menos 14 días en el grupo</b> (atajo <b>«14 días en el grupo»</b>). No hace falta contraseña.</>,
  },
  {
    icon: <Gift size={17} />, color: "#F472B6", title: "Regalos de Fortnite (pases y «Regalos de la tienda»)",
    body: <>No se necesita contraseña. El cliente agrega como amigo a uno de nuestros bots (<b>KIDSTORE0001</b> al <b>KIDSTORE0020</b>) y Epic exige <b>48 h de amistad</b> antes de poder regalar. Si aún no te agregó, usa <b>«Agrega un bot»</b>; si ya lo hizo, <b>«Ya nos agregaste»</b>. Cuando se cumplan las 48 h envía el regalo y marca Entregado.</>,
  },
  {
    icon: <Zap size={17} />, color: "#F7E463", title: "Invitación a kidstoreperu.net (regalos de la tienda, pavos, paquetes y Club)",
    body: <>Al marcar <b>Entregado</b>, el mensaje automático del chat y el correo <b>lo invitan solos</b> a comprar la próxima vez en la web automática; la página de su pedido se lo recuerda cuando confirma que lo recibió (o a las 48 h si no escribió nada). No tienes que enviarle nada. Si te pide algo más, usa el atajo <b>«⚡ Otro regalo»</b>, <b>«⚡ Más pavos»</b>, <b>«⚡ Otro paquete»</b> o <b>«⚡ Renovar el Club»</b> (sale el que toca; también puedes copiarlo a WhatsApp). Si prefiere comprarlo aquí, atiéndelo como siempre. No lo uses si tiene un problema sin resolver. No sale en pedidos de solo pases, de Región Ucrania o con productos de otros juegos; y si entregaste un <b>código del Club</b>, el chat y el correo le recuerdan canjearlo en vez de invitarlo.
      <br /><br /><b>Para todo:</b> necesita saldo cargado en esa web; con Yape o Plin a veces revisamos la recarga en nuestro horario. <b>Regalos:</b> con saldo y uno de nuestros bots agregado hace 48 h o más, son inmediatos y, pagando con Yape, Plin o banco peruano, cuestan lo mismo que aquí. <b>Pavos, paquetes y Club:</b> allí los precios pueden ser distintos. <b>Club:</b> recuérdale que espere a que termine el suyo; si compra otro antes, pierde el nuevo y no hay reembolso.</>,
  },
  {
    icon: <Ticket size={17} />, color: "#FBBF24", title: "Con link de activación (prueba de Discord Nitro de 3 meses)",
    body: <>No se entra a su cuenta. Pulsa <b>Marcar entregado</b> y <b>pega el link de activación</b> en su campo (la captura es opcional): al cliente le llega con el botón «Activar mi Nitro» y el mensaje de entrega lleva los pasos. También puedes pegar solo el link en la caja del chat. El link <b>vale 24 horas</b>. Requisitos del cliente: cuenta con <b>al menos 1 mes</b> de creada, que <b>nunca tuvo una suscripción activa de Nitro</b>, un <b>método de pago activo</b> (Discord cobra 0.99 US$ y los reembolsa de inmediato), y solo se activa <b>una vez por IP o método de pago</b>. Los atajos <b>«Requisitos»</b>, <b>«Cobro de 0.99 US$»</b>, <b>«1 vez por IP»</b> y <b>«Vale 24 h»</b> lo explican.</>,
  },
  {
    icon: <Link2 size={17} />, color: "#818CF8", title: "Mejoras de un servidor de Discord",
    body: <>Se aplican con su <b>enlace de invitación</b>: debe estar activo (sin caducidad ni límite de usos) y con el filtro anti-raid desactivado. Si no entra, usa <b>«Enlace vencido»</b>.</>,
  },
];

const STATES: { color: string; icon: ReactNode; label: string; help: string }[] = [
  { color: "#C084FC", icon: <Receipt size={13} />,     label: "Pago por verificar",    help: "El cliente subió la captura. Te toca revisarla." },
  { color: "#F59E0B", icon: <Clock size={13} />,       label: "Esperando pago",        help: "Pedido por WhatsApp: aún no envía su comprobante. Escríbele. Pasadas 48 h deja de contar como pendiente en Inicio." },
  { color: "#60A5FA", icon: <RotateCcw size={13} />,   label: "Pagado · por entregar", help: "Pago confirmado. Haz la entrega." },
  { color: "#22C55E", icon: <CheckCircle size={13} />, label: "Entregado",             help: "Listo. El chat se cierra solo a las 48 h o cuando el cliente confirma." },
  { color: "#F87171", icon: <XCircle size={13} />,     label: "Pago rechazado",        help: "El pago no era válido. Si luego envía uno correcto, puedes confirmarlo." },
  { color: "#EF4444", icon: <Ban size={13} />,         label: "Cancelado",             help: "Pedido anulado. Al cancelar puedes escribir un motivo (opcional) que el cliente verá." },
  { color: "#F9A8D4", icon: <Undo2 size={13} />,       label: "Reembolsado",           help: "Le devolviste el dinero (todo o una parte) y subiste la captura. El chat sigue abierto 48 h." },
];

const RULES: { ok: boolean; text: ReactNode }[] = [
  { ok: true,  text: <>Pide el acceso a la cuenta <b>solo</b> con el botón seguro del chat. Se borra al terminar.</> },
  { ok: false, text: <>Nunca pidas contraseñas por WhatsApp ni las copies a otro lado.</> },
  { ok: true,  text: <>Si llega un código de verificación, usa el atajo <b>«Pedir código»</b> en el chat.</> },
  { ok: true,  text: <>Reembolsa <b>después</b> de hacer la transferencia: la web no devuelve el dinero sola, solo lo registra y le manda tu captura al cliente.</> },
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

      <section className="rounded-2xl p-5 text-[13px] leading-relaxed [&_b]:text-white" style={{ ...card, color: "rgba(255,255,255,0.72)" }}>
        <h2 className="text-lg font-black text-white flex items-center gap-2"><Zap size={18} style={{ color: "#FBBF24" }} /> Atajos: respuestas listas</h2>
        <p className="mt-1">Debajo de los mensajes del chat están los <b>atajos de ese pedido</b>: cambian según el paso (pago, entrega, entregado,
          reembolso), el juego y cómo se entrega, y ya llevan el <b>nombre del cliente, el total y sus datos</b>. Al tocar uno se escribe en la caja:
          revísalo y pulsa Enviar.</p>
        <ul className="mt-3 grid gap-2 md:grid-cols-2">
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>Ver todos:</b> pulsa <b>⚡ Atajos</b> o escribe <b>/</b> en la caja. Sigue escribiendo para buscar (por ejemplo <b>/codigo</b> o <b>/bot</b>).</li>
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>Con el teclado:</b> ↑ ↓ para elegir, <b>Enter</b> o <b>Tab</b> para usarlo, <b>Esc</b> para cerrar.</li>
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>Por juego:</b> Fortnite (cuenta o regalo con bots), Club de Xbox, Wild Rift, Pokémon GO, Genshin, Honkai: Star Rail, Zenless, Wuthering Waves, Teamfight Tactics, Rocket League, Roblox (cuenta o grupo), Discord (cuenta, código o servidor) y recargas por UID.</li>
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>«Confirmar datos»:</b> le muestra al cliente los datos que dejó (Epic ID, UID, usuario…) para que los revise antes de entregar.</li>
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl p-5 text-[13px] leading-relaxed [&_b]:text-white" style={{ ...card, color: "rgba(255,255,255,0.72)" }}>
          <h2 className="text-lg font-black text-white flex items-center gap-2"><Keyboard size={18} style={{ color: "#60A5FA" }} /> Teclas rápidas (PC)</h2>
          <ul className="mt-3 space-y-1.5">
            {[
              ["Enter", "Enviar el mensaje"],
              ["Shift + Enter", "Nueva línea"],
              ["/", "Abrir los atajos (en la caja de escribir)"],
              ["Ctrl + V", "Pegar una imagen o captura (también se pueden arrastrar)"],
              ["Alt + ↓  /  Alt + ↑", "Siguiente o anterior chat de la lista"],
              ["Esc", "Cerrar una ventana o los atajos"],
            ].map(([k, v]) => (
              <li key={k} className="flex items-center gap-3">
                <kbd className="flex-shrink-0 min-w-[120px] text-center px-2 py-1 rounded-lg text-[12px] font-bold font-mono text-white"
                  style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)" }}>{k}</kbd>
                <span>{v}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3">En la lista de chats hay un <b>buscador</b>: nombre, n.º de pedido, producto o cualquier dato (Epic ID, UID, correo).</p>
        </section>

        <section className="rounded-2xl p-5 space-y-3 text-[13px] leading-relaxed [&_b]:text-white" style={{ ...card, color: "rgba(255,255,255,0.72)" }}>
          <h2 className="text-lg font-black text-white flex items-center gap-2"><ImageIcon size={18} style={{ color: "#A5B4FC" }} /> Datos del pedido</h2>
          <p>Cada producto tiene su <b>imagen</b> (tócala para verla en grande), el <b>juego y tipo</b> (por ejemplo «Fortnite · Tienda diaria · se envía como regalo»),
            el precio y su <b>código</b>. Así distingues productos que se llaman igual.</p>
          <p>Los <b>pavos y paquetes de Fortnite</b> llevan además una etiqueta con su región, también en las listas: <b>Global</b> (sirve para cualquier cuenta) o
            <b> Ucrania</b> (se compra en grivnas desde la PC, solo para cuentas con esa región).</p>
          <h3 className="text-[15px] font-black text-white flex items-center gap-2 pt-1"><Undo2 size={16} style={{ color: "#F9A8D4" }} /> Reembolsar</h3>
          <p>1) Devuelve el dinero desde tu Yape, Plin o banco. 2) En el chat pulsa <b>Reembolsar</b>: escribe cuánto devolviste (el total o una parte), el motivo
            y sube la <b>captura</b> (obligatoria). El cliente lo ve en su pedido y en el chat, y le llega un correo.</p>
        </section>
      </div>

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
          Al tocar el aviso se abre el chat de ese pedido; los avisos de reseñas por revisar abren <b>Reseñas</b> y los de pedidos por WhatsApp (sin captura) abren <b>Pedidos</b>. Usa <b>Enviar aviso de prueba</b> para comprobarlo.</p>
        <ul className="mt-3 grid gap-2 md:grid-cols-3">
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>PC (Chrome o Edge):</b> pulsa Activar avisos y elige «Permitir».</li>
          <li className="rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.03)" }}><b>Android (Chrome):</b> abre el panel, pulsa Activar avisos y «Permitir». Funciona con el celular bloqueado.</li>
          <li className="rounded-xl px-3 py-2.5 flex gap-2" style={{ background: "rgba(255,255,255,0.03)" }}><Smartphone size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#60A5FA" }} />
            <span><b>iPhone:</b> en Safari, Compartir → «Añadir a pantalla de inicio». Abre el panel desde ese ícono y activa los avisos (iOS 16.4 o más).</span></li>
        </ul>
        <p className="mt-3"><b>Si un cliente reporta un problema</b>, además del aviso queda en <b>Inicio</b> como «Clientes con un problema» y el primero en <b>Chats</b>, aunque ya lo hayas leído. Se quita cuando el cliente confirma que está todo bien o cuando pulsas <b>«Resuelto: cerrar chat»</b>.</p>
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
          <p className="flex gap-2.5"><BookMarked size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#F87171" }} />
            <span><b>Reclamos:</b> las hojas del Libro de Reclamaciones de la web. Tienes <b>15 días hábiles</b> para responder cada una por escrito, desde ahí mismo; te llega un aviso al recibirla y otro cuando está por vencer.</span></p>
          <p className="flex gap-2.5"><Zap size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#93C5FD" }} />
            <span><b>Entregas automáticas:</b> qué juegos se recargan solos, el saldo, lo que cuesta cada recarga y tu ganancia.</span></p>
          <p className="flex gap-2.5"><ToggleRight size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#C084FC" }} />
            <span><b>Cobro con captura:</b> elige qué juegos piden la captura del pago y se atienden por chat. Apagado, ese juego vuelve a WhatsApp.</span></p>
          <p className="flex gap-2.5"><Eye size={17} className="flex-shrink-0 mt-0.5" style={{ color: "#60A5FA" }} />
            <span><b>Qué se muestra:</b> oculta un juego, una pestaña o un producto sin borrarlo (por ejemplo, si se agotó).</span></p>
        </section>
      </div>
    </div>
  );
}
