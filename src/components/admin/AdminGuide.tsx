"use client";
// Panel → Guía rápida (dic 2026): cómo se atiende un pedido, qué significa cada estado y las reglas
// de la casa. Pensada para cualquier administrador nuevo: sin términos técnicos.
import type { ReactNode } from "react";
import {
  ArrowRight, AtSign, BadgeCheck, Ban, Bell, BookMarked, ChevronDown, Eye, Gift, Hash, KeyRound, LayoutDashboard, Link2, MessageCircle, MoreHorizontal, Pencil, QrCode, Receipt, ShieldCheck, ShoppingBag, Smartphone, Sparkles, Star,
  SunMoon, Ticket, ToggleRight, Truck, Undo2, Users, Zap, type LucideIcon,
} from "lucide-react";
import { FIRST_BOT, LAST_BOT } from "@/data/fortniteBots";
import { TIKTOK_MAX_COINS } from "@/lib/tiktok";
import { tone, type Tone } from "@/lib/tones";
import { STATUS_ORDER, statusOf, StatusPill } from "./panel/status";

const STEPS: { Icon: LucideIcon; t: Tone; title: string; body: ReactNode }[] = [
  {
    Icon: Receipt, t: "violet", title: "Llega el pedido con su captura",
    body: <>Te llega un aviso al celular o a la PC y aparece en <b>Inicio</b>, en «Esperan algo de ti», como <b>Pago por verificar</b>. Toca el aviso (o abre el chat del pedido): ahí ves la captura del pago.</>,
  },
  {
    Icon: ShieldCheck, t: "ok", title: "Revisa el pago y confirma",
    body: <>Mira en tu Yape/Plin/banco que el <b>monto</b>, la <b>fecha</b> y el <b>n.º de operación</b> coincidan. Si todo está bien pulsa <b>Confirmar pago</b>. Si no, pulsa <b>Más → Rechazar el pago</b> y elige el motivo (el cliente lo verá).
      <br /><br />Si algo no cuadra (un precio distinto, una captura o un número de pedido repetidos, muchas unidades), antes de confirmar sale un <b>aviso rojo</b> con lo que hay que mirar y una casilla que debes marcar. Léelo: no es un trámite. Si un cliente rechazado envía otra captura, el pedido vuelve a <b>Inicio</b> como <b>«Mandó otra captura»</b>.</>,
  },
  {
    Icon: KeyRound, t: "info", title: "Haz la entrega",
    body: <>Al confirmar, el cliente recibe un mensaje automático con lo que debe hacer. Si el juego necesita entrar a su cuenta, él la envía con el <b>botón seguro</b> del chat (cifrado). Si es por UID, ID o grupo, el dato está en <b>«Datos del pedido»</b> (en la PC, a la derecha del chat), con la <b>imagen de cada producto</b>. Los regalos y los códigos van distinto: mira <b>«Según el producto»</b> abajo.</>,
  },
  {
    Icon: Truck, t: "ok", title: "Marca «Entregado»",
    body: <>Cuando termines, pulsa <b>Marcar entregado</b> en el chat. Puedes adjuntar <b>hasta 6 capturas</b> de la entrega: elígelas, <b>pégalas con Ctrl+V</b> o arrástralas a la ventana. El cliente las ve y la primera puede ir en su reseña pública, así que <b>que no se vean correos ni datos</b> de su cuenta. Al terminar, <b>Atender siguiente</b> te lleva al cliente que más espera.</>,
  },
  {
    Icon: Star, t: "warn", title: "Reseña",
    body: <>Al entregar, al cliente le salen <b>las estrellas</b> en su pedido, en el chat y en el correo: con tocarlas y pulsar «Publicar mi reseña», <b>sale sola en la web</b> (buena o mala). Si no la deja, <b>al día siguiente se la recordamos una vez</b>. Solo las que podrían tener insultos o datos personales esperan en <b>Reseñas</b> a que las revises.</>,
  },
];

// Cómo se entrega cada tipo de producto (el chat ya muestra las respuestas rápidas que tocan).
const KINDS: { Icon: LucideIcon; t: Tone; title: string; body: ReactNode }[] = [
  {
    Icon: KeyRound, t: "info", title: "Entrando a su cuenta",
    body: <>Pavos, paquetes, Club vía Xbox y la mayoría de juegos. El cliente envía el acceso con el <b>botón seguro</b> del chat. Si el juego lo permite, elige <b>con qué inicia sesión</b> (lo ves en los datos del pedido); su correo o usuario y su contraseña los ves al <b>abrir el acceso en el chat</b>. Si llega un código de verificación, usa el atajo <b>«Pedir código»</b> (ya dice de dónde llega: Epic, Riot, HoYoverse…); mientras estás dentro, <b>«No inicies sesión»</b>. En <b>Brawl Stars</b> no hay contraseña: te envía el correo de su Supercell ID; pregúntale <b>«¿Estás atento?»</b>, entra y pídele el código que le llega. En League of Legends la cuenta debe ser de <b>LAN o LAS</b> y en Wild Rift, de <b>Latinoamérica</b>; los pedidos <b>«Región Ucrania»</b> se compran en grivnas desde la PC, en su cuenta con esa región.</>,
  },
  {
    Icon: Ticket, t: "cyan", title: "Club de Fortnite Global: con código o con su cuenta",
    body: <>Al comprarlo el cliente <b>no da datos</b>. Cuando confirmas el pago, elige en su chat: <b>«Lo activo yo mismo»</b> o <b>«Actívenlo ustedes»</b> (te llega un aviso y el chat lo dice arriba).
      Si eligió el código, el botón principal del chat es <b>«Enviar código del Club»</b>: púlsalo y pega el código de kidstoreperu.net (solo el código, el enlace o el mensaje completo; también puedes pegarlo directo en la caja del chat).
      Le llega con botones para <b>copiarlo y canjearlo</b>, y el pedido pasa <b>solo a Entregado</b> (si lleva algo más, ese queda por entregar). Si necesitas mandarle otro, está en <b>Más → Enviar un código del Club</b>. Si eligió que lo actives tú, es como «Entrando a su cuenta».
      En <b>Inicio</b> también dice «Enviar código del Club» y, en la lista de chats, lleva la etiqueta del código.</>,
  },
  {
    Icon: Hash, t: "violet", title: "Por UID o ID de jugador",
    body: <>Marvel Rivals, Honor of Kings, Free Fire, Blood Strike, Stumble Guys y Wuthering Waves «por UID»; en Mobile Legends, el ID y además el <b>Zone ID</b>. No hace falta contraseña: el dato está en «Datos del pedido». Si dudas, usa <b>«Confirma tu UID»</b>. Haz la recarga y marca Entregado.</>,
  },
  {
    Icon: Gift, t: "info", title: "Regalos de la tienda que se envían solos",
    body: <>Con los regalos encendidos en <b>Entregas automáticas</b>, la web comprueba al cliente <b>antes de cobrarle</b> (si su usuario existe, si ya es amigo de una de tus cuentas y si el objeto alcanza a llegarle). Al pulsar <b>Confirmar pago</b>, el regalo se pide a tu panel de regalos y sale en cuanto Fortnite lo permite; el pedido pasa solo a <b>Entregado</b>. Los pases siguen a mano.
      <br /><br />Mientras espera las 48 h verás <b>«Sale solo»</b>: <b>no lo envíes a mano</b>, le llegaría dos veces. Si el cliente se equivocó de usuario, pulsa <b>Corregir el usuario</b>. Si dice <b>«Puede que haya llegado»</b>, pregúntale antes de volver a enviarlo. Para devolver el dinero, abre <b>Reembolsar</b>: ahí mismo te dice si el regalo ya llegó o te deja detenerlo primero.
      <br /><br />Si el pedido lleva además <b>algo a mano</b> (por ejemplo, pavos), entrégalo y pulsa <b>Ya lo entregué</b>: añade las capturas y al cliente le llega el aviso. El pedido deja de pedirte nada y pasa solo a <b>Entregado</b> cuando sale el regalo. ¿Lo marcaste por error? Pulsa <b>Deshacer</b>.</>,
  },
  {
    Icon: Zap, t: "info", title: "Recargas que se entregan solas",
    body: <>En los juegos encendidos en <b>Entregas automáticas</b>, al pulsar <b>Confirmar pago</b> la recarga se compra sola con el saldo de EyadStore; cuando llega (normalmente en pocos minutos), el pedido pasa a <b>Entregado</b> y se le avisa al cliente. Por eso, <b>confirma solo si ya viste el dinero</b> y mira antes <b>a qué ID irá</b> (sale en el pedido y al confirmar): si el cliente te dio otro por el chat, pulsa primero <b>Corregir el ID</b>.
      <br /><br />El pedido muestra cómo va. Si dice <b>«No se compró»</b> o <b>«Falló»</b>, ahí está el motivo (ID que no existe, sin saldo, precio que subió…): si fue el ID, pulsa <b>Corregir el ID</b>; si no, resuélvelo y pulsa <b>Reintentar</b>, o haz la recarga a mano y marca el pedido Entregado (<b>si ya la hiciste a mano, no pulses Reintentar</b>: se compraría otra vez). Si dice que EyadStore <b>rechazó la conexión</b>, escríbele a su soporte con el código que sale ahí; con <b>«Probar permiso de compra»</b>, en Entregas automáticas, ves si nos sigue bloqueando sin gastar nada. Si el pedido tiene varias recargas y haces una a mano, márcala con <b>Ya la hice a mano</b> para que no se compre otra vez; si era lo último que faltaba, el pedido pasa solo a Entregado. Si dice <b>«Anulada»</b>, cambiaste el pedido antes de que se comprara: si todavía falta, pulsa <b>Comprar ahora</b>. Si dice <b>«Recargando…»</b>, <b>espera</b>: si la haces a mano, el cliente la recibe dos veces. Para detener todo: <b>Pausar todo</b>.</>,
  },
  {
    Icon: AtSign, t: "warn", title: "Robux con solo el usuario de Roblox",
    body: <>Es la opción principal de Roblox: se envían a su usuario y no hace falta contraseña. Con Roblox encendido en <b>Entregas automáticas</b> se compran solos. Su cuenta debe ser de <b>18 años o más</b> y tener activada la <b>verificación en dos pasos</b> (el cliente lo confirma antes de pagar). Se venden de <b>10 a 5.000 Robux</b>.
      <br /><br />Si dice <b>«Falló»</b>, no se cobró: Roblox pudo no aceptar esa cuenta. Usa <b>Corregir el usuario</b> si estaba mal, u ofrécele cargarlos entrando a su cuenta (atajo <b>«Ofrecer Vía Cuenta»</b>): si acepta, pulsa <b>Pasar a Vía Cuenta</b> en el pedido, y al cliente le sale el botón seguro para enviarte su acceso. Por cuenta solo hay 80, 500, 1.000, 2.000, 5.000 y 10.000: si compró otra cantidad, acuerda antes cuántos recibirá. Si no acepta, devuélvele el dinero. Los Robux enviados a otra cuenta no se pueden recuperar.</>,
  },
  {
    Icon: Users, t: "cyan", title: "Robux desde el grupo de Roblox",
    body: <>Se envían desde nuestro grupo a su usuario: debe llevar <b>al menos 14 días en el grupo</b> (atajo <b>«14 días en el grupo»</b>). No hace falta contraseña.</>,
  },
  {
    Icon: Gift, t: "pink", title: "Regalos de Fortnite (pases y «Regalos de la tienda»)",
    body: <>No se necesita contraseña. El cliente agrega como amigo a varios de nuestros bots (<b>{FIRST_BOT}</b> al <b>{LAST_BOT}</b>) y Epic exige <b>48 h de amistad</b> antes de poder regalar. Si aún no te agregó, usa <b>«Agrega un bot»</b>; si ya lo hizo, <b>«Ya nos agregaste»</b>. Cuando se cumplan las 48 h envía el regalo y marca Entregado.</>,
  },
  {
    Icon: Zap, t: "primary", title: "Invitación a kidstoreperu.net (regalos de la tienda, pavos, paquetes y Club)",
    body: <>Al marcar <b>Entregado</b>, el mensaje automático del chat y el correo <b>lo invitan solos</b> a comprar la próxima vez en la web automática; la página de su pedido se lo recuerda cuando confirma que lo recibió (o a las 48 h si no escribió nada). No tienes que enviarle nada. Si te pide algo más, usa el atajo <b>«Otro regalo»</b>, <b>«Más pavos»</b>, <b>«Otro paquete»</b> o <b>«Renovar el Club»</b> (sale el que toca; también puedes copiarlo a WhatsApp). Si prefiere comprarlo aquí, atiéndelo como siempre. No lo uses si tiene un problema sin resolver. No sale en pedidos de solo pases, de Región Ucrania o con productos de otros juegos; y si entregaste un <b>código del Club</b>, el chat y el correo le recuerdan canjearlo en vez de invitarlo.
      <br /><br /><b>Para todo:</b> necesita saldo cargado en esa web; con Yape o Plin a veces revisamos la recarga en nuestro horario. <b>Regalos:</b> con saldo y uno de nuestros bots agregado hace 48 h o más, son inmediatos y, pagando con Yape, Plin o banco peruano, cuestan lo mismo que aquí. <b>Pavos, paquetes y Club:</b> allí los precios pueden ser distintos. <b>Club:</b> recuérdale que espere a que termine el suyo; si compra otro antes, pierde el nuevo y no hay reembolso.</>,
  },
  {
    Icon: Ticket, t: "warn", title: "Con link de activación (prueba de Discord Nitro de 3 meses)",
    body: <>No se entra a su cuenta. Pulsa <b>Marcar entregado</b> y <b>pega el link de activación</b> en su campo (la captura es opcional): al cliente le llega con el botón «Activar mi Nitro» y el mensaje de entrega lleva los pasos. También puedes pegar solo el link en la caja del chat. El link <b>vale 24 horas</b>. Requisitos del cliente: cuenta con <b>al menos 1 mes</b> de creada, que <b>nunca tuvo una suscripción activa de Nitro</b>, un <b>método de pago activo</b> (Discord cobra 0.99 US$ y los reembolsa de inmediato), y solo se activa <b>una vez por IP o método de pago</b>. Los atajos <b>«Requisitos»</b>, <b>«Cobro de 0.99 US$»</b>, <b>«1 vez por IP»</b> y <b>«Vale 24 h»</b> lo explican.</>,
  },
  {
    Icon: QrCode, t: "pink", title: "Monedas de TikTok: el cliente aprueba desde su app",
    body: <><b>Nunca le pidas su contraseña.</b> Antes de confirmar, <b>mira el dinero en tu banco o Yape</b>: una recarga hecha no se puede deshacer.
      <br /><br /><b>Antes de encender TikTok</b> en Productos, activa el <b>código de 6 cifras</b> en Seguridad: sin él, el panel no manda ningún QR.
      <br /><br />El chat te dice arriba en qué paso va. Cuando el cliente toca <b>«Estoy listo»</b> te llega un aviso y tienes <b>15 minutos</b>: abre <b>tiktok.com/login/qrcode</b> en una <b>ventana de incógnito</b>, recárgala con F5 para que el QR esté recién hecho, haz <b>clic derecho en el QR → Copiar imagen</b> y pega con <b>Ctrl + V</b> en el chat de su pedido: sale solo. En su celular le aparece el botón «Aprobar en TikTok» (en computadora, el QR), dura <b>menos de 2 minutos</b> y solo puede haber <b>uno a la vez</b> en toda la tienda. La imagen no se guarda ni se manda por el chat. Si pasan los 15 minutos sin que le mandes uno, el pedido sale en Inicio como «Se le pasó el tiempo» hasta que le escribas: pulsa <b>Escribirle</b>.
      <br /><br /><b>Si tu ventana de TikTok pide un código</b>, mira a dónde lo mandó y pulsa <b>Su celular</b> o <b>Su correo</b>: al cliente le sale una casilla. Cuando lo escriba, lo ves en grande arriba de su chat con <b>Copiar código</b>; se borra solo a los 5 minutos. Si TikTok lo acepta, mira el @ y pulsa <b>Entró: es @usuario</b> (o <b>Funcionó: sigo recargando</b>, si ya estabas dentro). Si no lo acepta, pulsa <b>No sirvió: pedirle otro código</b>. No marques «Confiar en este dispositivo». Los códigos nunca van por el chat ni por WhatsApp.
      <br /><br />Cuando se abra una cuenta, <b>primero mira que su @ sea el del pedido</b> y después pulsa <b>Sí, es @usuario</b>. Si es otra, no recargues: cierra esa sesión y pulsa <b>Se abrió otra cuenta</b>. Si el cliente te escribe que puso mal su usuario, corrígelo en <b>Más → Corregir el usuario</b>. Solo recarga: no toques nada más. Al terminar, en este orden: <b>1)</b> captura el @ y el saldo y pégala en el chat (<b>Ctrl + V</b> abre la entrega), <b>2)</b> quita tu tarjeta, <b>3)</b> cierra la sesión y <b>4)</b> márcalo entregado. Si lo cancelas, rechazas o reembolsas a medias, antes haz el 2 y el 3.
      <br /><br />Si TikTok no permite la recarga o la bloquea, devuelve el dinero: <b>Más → Reembolsar</b>, motivo «TikTok no permitió la recarga». Máximo <b>{TIKTOK_MAX_COINS.toLocaleString("de-DE")} monedas</b> por pedido: en los grandes, mira dos veces que el dinero esté en tu cuenta.</>,
  },
  {
    Icon: Link2, t: "info", title: "Mejoras de un servidor de Discord",
    body: <>Se aplican con su <b>enlace de invitación</b>: debe estar activo (sin caducidad ni límite de usos) y con el filtro anti-raid desactivado. Si no entra, usa <b>«Enlace vencido»</b>.</>,
  },
];

const CHAT: { Icon: LucideIcon; t: Tone; title: string; body: ReactNode }[] = [
  { Icon: ArrowRight, t: "primary", title: "Siguiente pendiente",
    body: <>Arriba de la lista de chats está a quién atender ahora, y por qué espera: primero los que avisaron de un problema y luego el que lleva más tiempo. Tócalo o pulsa <b>Alt + N</b>: así atiendes en orden sin buscar.</> },
  { Icon: MoreHorizontal, t: "info", title: "Botón «Más»",
    body: <>Lo que se usa menos: <b>Rechazar el pago</b>, <b>Reembolsar</b>, <b>Copiar todo el pedido</b>, <b>Copiar enlace del pedido</b>, <b>Escribir por WhatsApp</b> y, en el Club, <b>Enviar un código del Club</b>.</> },
  { Icon: Pencil, t: "warn", title: "Borradores",
    body: <>Si dejas una respuesta a medias y abres otro chat, no se pierde: ese chat dice <b>«Borrador»</b> en la lista. Se guardan en esa pestaña del navegador y <b>se borran al cerrar sesión</b>.</> },
  { Icon: Users, t: "violet", title: "Si son dos atendiendo",
    body: <>Si otra persona cambió el pedido mientras lo tenías abierto, el panel no lo pisa: te avisa <b>cómo quedó</b> y lo pone al día para que decidas con lo último.</> },
];

/** Lo que ayuda a decidir en cada estado (el nombre, el color y el icono salen de ./panel/status). */
const STATES: Record<string, string> = {
  verificar: "El cliente subió la captura. Te toca revisarla.",
  pendiente: "Pedido por WhatsApp: aún no envía su comprobante. Escríbele. Pasadas 48 h deja de contar como pendiente en Inicio.",
  procesando: "Pago confirmado. Haz la entrega.",
  entregado: "Listo. El chat se cierra solo a las 48 h o cuando el cliente confirma.",
  rechazado: "El pago no era válido. Si manda otra captura, vuelve a Inicio: si es correcta, confírmala; si tampoco vale, recházala también.",
  cancelado: "Pedido anulado. Al cancelar puedes escribir un motivo (opcional), que el cliente verá en su pedido.",
  reembolsado: "Le devolviste el dinero (todo o una parte) y subiste la captura. El chat sigue abierto 48 h.",
};

const RULES: { ok: boolean; text: ReactNode }[] = [
  { ok: true,  text: <>Pide el acceso a la cuenta <b>solo</b> con el botón seguro del chat. Se borra al terminar.</> },
  { ok: false, text: <>Nunca pidas contraseñas por WhatsApp ni las copies a otro lado.</> },
  { ok: true,  text: <>Si llega un código de verificación, usa el atajo <b>«Pedir código»</b> en el chat.</> },
  { ok: true,  text: <>Reembolsa <b>después</b> de hacer la transferencia: la web no devuelve el dinero sola, solo lo registra y le manda tu captura al cliente.</> },
  { ok: true,  text: <>Avisa al cliente con <b>«No inicies sesión»</b> mientras estás dentro de su cuenta.</> },
  { ok: false, text: <>No confirmes un pago sin ver el dinero en la cuenta: una captura se puede editar.</> },
  { ok: true,  text: <>Las reseñas buenas y malas se publican solas. Quita de la web solo las que tengan insultos o datos personales; a una mala, respóndele resolviendo el problema por el chat.</> },
];

const SECTIONS = [["pasos", "Paso a paso"], ["producto", "Según el producto"], ["estados", "Estados"], ["chat", "En el chat"], ["atajos", "Atajos y teclas"], ["avisos", "Avisos"], ["reglas", "Reglas"], ["secciones", "Las secciones"]];
const REST: { Icon: LucideIcon; t: Tone; body: ReactNode }[] = [
  { Icon: LayoutDashboard, t: "primary", body: <><b>Inicio:</b> quién espera algo de ti (primero los problemas y luego el que lleva más tiempo), y las <b>ventas</b> de hoy, 7 días, este mes, el pasado u <b>otro mes</b>, por método de pago. Cada devolución se resta el día en que la hiciste. Se descargan para Excel con <b>Descargar CSV</b>.</> },
  { Icon: MessageCircle, t: "ok", body: <><b>Chats:</b> todos los pedidos con captura. Los que tienen número verde tienen mensajes sin leer.</> },
  { Icon: ShoppingBag, t: "primary", body: <><b>Pedidos:</b> la lista completa. Busca por número (<b>#8001</b>), nombre, correo, teléfono, producto o ID del juego. Los pedidos por WhatsApp (sin captura) se atienden con el botón <b>WhatsApp</b>, y los que llevan más de 48 h sin pagar se cancelan juntos con <b>Revisar y cancelar</b> (la casilla <b>«Avisar al cliente»</b> decide si les llega el correo). Si buscas uno de hace meses y no sale, pulsa <b>Buscar en todo el historial</b>.</> },
  { Icon: Users, t: "cyan", body: <><b>Clientes:</b> quién compró, cuánto pagó en total y todos sus pedidos.</> },
  { Icon: BookMarked, t: "danger", body: <><b>Reclamos:</b> las hojas del Libro de Reclamaciones de la web. Tienes <b>15 días hábiles</b> para responder cada una por escrito, desde ahí mismo; te llega un aviso al recibirla y otro cuando está por vencer.</> },
  { Icon: Zap, t: "info", body: <><b>Entregas automáticas:</b> qué juegos se recargan solos, el saldo, lo que cuesta cada recarga y tu ganancia; también, los regalos de la tienda de Fortnite.</> },
  { Icon: ToggleRight, t: "violet", body: <><b>Cobro con captura:</b> elige qué juegos piden la captura del pago y se atienden por chat. Apagado, ese juego vuelve a WhatsApp.</> },
  { Icon: Eye, t: "info", body: <><b>Qué se muestra:</b> oculta un juego, una pestaña o un producto sin borrarlo (por ejemplo, si se agotó).</> },
  { Icon: Sparkles, t: "warn", body: <><b>Temporada:</b> la decoración de fechas especiales, como Halloween. Sigue el calendario sola.</> },
  { Icon: ShieldCheck, t: "ok", body: <><b>Seguridad:</b> activa ahí la <b>verificación en dos pasos</b> (además de la contraseña, pide un código de tu celular), comprueba que el <b>respaldo</b> de cada día está hecho, quita los equipos que ya no usas de los que reciben avisos y mira los últimos movimientos del panel.</> },
  { Icon: SunMoon, t: "cyan", body: <><b>Tema claro u oscuro:</b> se cambia al final del menú (también en el celular) y se recuerda en ese equipo.</> },
];
const KEYS = [
  ["Enter", "Enviar el mensaje"], ["Shift + Enter", "Nueva línea"], ["/", "Abrir los atajos (en la caja de escribir)"], ["Ctrl + V", "Pegar una imagen o captura (también se pueden arrastrar)"],
  ["Ctrl + B / Ctrl + I", "Negrita o cursiva en lo que seleccionaste (también escribiendo *así* o _así_, como en WhatsApp)"],
  ["Alt + N", "Abrir el siguiente chat por atender"], ["Alt + ↓ / Alt + ↑", "Siguiente o anterior chat de la lista"], ["Esc", "Cerrar una ventana o los atajos"],
];
const TEXT = "text-sm leading-relaxed text-muted [&_b]:text-ink";
const Dot = ({ Icon, t }: { Icon: LucideIcon; t: Tone }) => <span aria-hidden className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl" style={tone(t)}><Icon size={19} /></span>;

function Section({ id, title, intro, children }: { id: string; title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section id={`guia-${id}`} aria-labelledby={`guia-${id}-t`} className="scroll-mt-4">
      <h2 id={`guia-${id}-t`} className="text-xl font-bold text-ink">{title}</h2>
      {intro && <p className={`mt-1 max-w-3xl ${TEXT}`}>{intro}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function AdminGuide() {
  return (
    <div className="mx-auto max-w-[1180px] space-y-10 pb-6">
      <nav aria-label="Partes de la guía" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 sm:flex-wrap [&::-webkit-scrollbar]:hidden">
        {SECTIONS.map(([id, label]) => (
          <button key={id} type="button" onClick={() => document.getElementById(`guia-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="min-h-10 flex-shrink-0 whitespace-nowrap rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-muted transition-colors hover:border-primary hover:text-ink">{label}</button>
        ))}
      </nav>

      <Section id="pasos" title="Cómo se atiende un pedido" intro={<>Todo se hace desde el <b>chat del pedido</b>. Arriba tiene <b>un botón principal</b>, que cambia según el paso (Confirmar pago, Marcar entregado…), y lo demás está en <b>Más</b>: rechazar, reembolsar, copiar el pedido, su enlace y WhatsApp.</>}>
        <ol className="panel divide-y divide-line-soft">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-4 p-4 lg:px-5">
              <Dot Icon={s.Icon} t={s.t} />
              <div className={`min-w-0 max-w-3xl ${TEXT}`}><h3 className="mb-0.5 text-[15px] font-bold text-ink">{i + 1}. {s.title}</h3>{s.body}</div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="producto" title="Según el producto" intro="El paso 3 cambia según lo que compró. El chat ya te muestra las respuestas rápidas que tocan.">
        <div className="panel divide-y divide-line-soft overflow-hidden">
          {KINDS.map((k) => (
            <details key={k.title} className="group">
              <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 px-4 py-3 transition-colors hover:bg-card-hover lg:px-5 [&::-webkit-details-marker]:hidden">
                <Dot Icon={k.Icon} t={k.t} /><h3 className="min-w-0 flex-1 text-[15px] font-bold text-ink">{k.title}</h3>
                <ChevronDown size={18} aria-hidden className="flex-shrink-0 text-subtle transition-transform group-open:rotate-180" />
              </summary>
              <div className={`max-w-4xl px-4 pb-5 lg:pl-[76px] lg:pr-5 ${TEXT}`}>{k.body}</div>
            </details>
          ))}
        </div>
      </Section>

      <Section id="estados" title="Qué significa cada estado">
        <ul className="panel divide-y divide-line-soft">
          {STATUS_ORDER.map((s) => (
            <li key={s} className="grid items-center gap-x-6 gap-y-1.5 px-4 py-3 sm:grid-cols-[210px_minmax(0,1fr)] lg:px-5"><span><StatusPill status={s} /></span><span className={TEXT}>{STATES[s] ?? statusOf(s).help}</span></li>
          ))}
        </ul>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className={`panel p-4 lg:p-5 ${TEXT}`}>
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-ink"><Undo2 size={18} aria-hidden className="text-pink" /> Cómo reembolsar</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <li>Devuelve el dinero desde tu Yape, Plin o banco.</li>
              <li>En el chat pulsa <b>Más → Reembolsar</b>: escribe cuánto devolviste (el total o una parte), el motivo y sube la <b>captura</b> (obligatoria).</li>
              <li>El cliente lo ve en su pedido y en el chat, y le llega un correo.</li>
              <li>Si ya le habías devuelto algo, el panel te lo dice y pregunta antes de registrar otra devolución. En las ventas se cuentan todas.</li>
            </ol>
          </div>
          <div className={`panel p-4 lg:p-5 ${TEXT}`}>
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-ink"><Receipt size={18} aria-hidden className="text-info" /> Datos del pedido</h3>
            <p className="mt-2">Cada producto tiene su <b>imagen</b> (tócala para verla en grande), el <b>juego y tipo</b> (por ejemplo «Fortnite · Tienda diaria · se envía como regalo»), el precio y su <b>código</b>. Así distingues productos que se llaman igual.</p>
            <p className="mt-2">Los <b>pavos y paquetes de Fortnite</b> llevan además su región, también en las listas: <b>Global</b> (sirve para cualquier cuenta) o <b>Ucrania</b> (se compra en grivnas desde la PC, solo para cuentas con esa región).</p>
          </div>
        </div>
      </Section>

      <Section id="chat" title="Trabajar rápido en el chat">
        <div className={`panel grid gap-x-8 gap-y-5 p-4 md:grid-cols-2 lg:p-5 ${TEXT}`}>
          {CHAT.map((c) => (
            <div key={c.title} className="flex gap-3.5"><Dot Icon={c.Icon} t={c.t} /><div className="min-w-0"><h3 className="mb-0.5 text-[15px] font-bold text-ink">{c.title}</h3>{c.body}</div></div>
          ))}
        </div>
      </Section>

      <Section id="atajos" title="Atajos y teclas rápidas" intro={<>Debajo de los mensajes del chat están los <b>atajos de ese pedido</b>: cambian según el paso, el juego y cómo se entrega, y ya llevan el <b>nombre del cliente, el total y sus datos</b>. Al tocar uno se escribe en la caja: revísalo y pulsa Enviar.</>}>
        <div className="grid gap-4 lg:grid-cols-2">
          <ul className={`panel space-y-3 p-4 lg:p-5 ${TEXT}`}>
            <li><b>Ver todos:</b> pulsa <b>Atajos</b> o escribe <b>/</b> en la caja. Sigue escribiendo para buscar (por ejemplo <b>/codigo</b> o <b>/bot</b>).</li>
            <li><b>Con el teclado:</b> ↑ ↓ para elegir, <b>Enter</b> o <b>Tab</b> para usarlo, <b>Esc</b> para cerrar.</li>
            <li><b>Por juego:</b> Fortnite (cuenta o regalo con bots), Club de Xbox, League of Legends, Brawl Stars, Wild Rift, Pokémon GO, Genshin, Honkai: Star Rail, Zenless, Wuthering Waves, Teamfight Tactics, Rocket League, Roblox (cuenta o grupo), Discord (cuenta, código o servidor) y recargas por UID.</li>
            <li><b>«Confirmar datos»:</b> le muestra al cliente los datos que dejó (Epic ID, UID, usuario…) para que los revise antes de entregar.</li>
          </ul>
          <div className={`panel p-4 lg:p-5 ${TEXT}`}>
            <h3 className="text-[15px] font-bold text-ink">Teclas (en la PC)</h3>
            <ul className="mt-3 space-y-2">
              {KEYS.map(([k, v]) => <li key={k} className="flex items-center gap-3"><kbd className="min-w-[136px] flex-shrink-0 rounded-lg border border-line bg-sunken px-2 py-1 text-center font-mono text-xs font-bold text-ink">{k}</kbd><span>{v}</span></li>)}
            </ul>
            <p className="mt-3">En la lista de chats hay un <b>buscador</b>: nombre, n.º de pedido, producto o cualquier dato (Epic ID, UID, correo).</p>
          </div>
        </div>
      </Section>

      <Section id="avisos" title="Avisos en tu celular o PC" intro={<>Actívalos en cada dispositivo que uses: toca la <b>campana</b> (arriba a la derecha) y luego <b>Activar avisos</b>.</>}>
        <div className={`panel space-y-3 p-4 lg:p-5 ${TEXT}`}>
          <p className="flex gap-3"><Bell size={18} aria-hidden className="mt-0.5 flex-shrink-0 text-warn" /><span>Te avisan al instante, aunque el panel esté cerrado, de: pedidos nuevos, pagos por verificar, mensajes de clientes, accesos recibidos, clientes con un problema y reseñas para revisar o de 1–2 estrellas. Al tocar el aviso se abre el chat de ese pedido; los avisos de reseñas por revisar abren <b>Reseñas</b> y los de pedidos por WhatsApp (sin captura) abren <b>Pedidos</b>. Con <b>Enviar aviso de prueba</b>, en la campana, compruebas que funcionan.</span></p>
          <ul className="grid gap-x-8 gap-y-3 border-y border-line-soft py-4 md:grid-cols-3">
            <li><b>PC (Chrome o Edge):</b> pulsa Activar avisos y elige «Permitir».</li>
            <li><b>Android (Chrome):</b> pulsa Activar avisos y «Permitir». Funciona con el celular bloqueado. También puedes instalarlo como app.</li>
            <li><Smartphone size={16} aria-hidden className="mr-1 inline text-info" /><b>iPhone:</b> primero instálalo (Menú → <b>Instalar en este celular</b>). Ábrelo desde el icono nuevo y activa los avisos ahí: en el navegador el iPhone no los deja llegar.</li>
          </ul>
          <p><b>Si un cliente reporta un problema</b>, además del aviso queda en <b>Inicio</b>, en «Esperan algo de ti», y de primero en <b>Chats</b>, aunque ya lo hayas leído. Se quita cuando el cliente confirma que está todo bien o cuando pulsas <b>«Resuelto: cerrar»</b>.</p>
          <p>En Inicio, el tiempo de espera se pone <b>ámbar a los 15 minutos</b> y <b>rojo a los 30</b>, solo en horario de atención. Los regalos de Fortnite que aún cumplen sus 48 h de amistad no se ponen en rojo.</p>
          <p>El cliente también recibe avisos (si los activa en la página de su pedido) cuando confirmas el pago, le escribes o entregas; si no, le llega un correo.</p>
        </div>
      </Section>

      <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-6">
        <Section id="reglas" title="Reglas de la casa">
          <ul className="panel divide-y divide-line-soft">
            {RULES.map((r, i) => (
              <li key={i} className={`flex items-start gap-3 px-4 py-3 lg:px-5 ${TEXT}`}>
                {r.ok ? <BadgeCheck size={19} aria-label="Sí" className="mt-0.5 flex-shrink-0 text-ok" /> : <Ban size={19} aria-label="No" className="mt-0.5 flex-shrink-0 text-danger" />}
                <span>{r.text}</span>
              </li>
            ))}
          </ul>
        </Section>
        <Section id="secciones" title="Las demás secciones">
          <ul className="panel divide-y divide-line-soft">
            {REST.map((r, i) => <li key={i} className={`flex items-start gap-3 px-4 py-3 lg:px-5 ${TEXT}`}><r.Icon size={19} aria-hidden className="mt-0.5 flex-shrink-0" style={{ color: `var(--${r.t})` }} /><span>{r.body}</span></li>)}
          </ul>
        </Section>
      </div>
    </div>
  );
}
