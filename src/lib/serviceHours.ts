// Horario de atención de KidStore (hora de Perú: UTC-5 todo el año, sin horario de verano).
//   Lunes a viernes:   9:00 a. m. – 11:00 p. m.
//   Sábado y domingo:  2:00 p. m. – 11:00 p. m.
// Fuera de ese horario los pedidos se registran igual y se atienden al abrir (a veces antes, si el
// admin anda conectado). Para cambiar el horario, edita HOURS aquí Y en back/src/lib/hours.js.

/** [hora de apertura, hora de cierre] por día (0 = domingo … 6 = sábado). */
export const HOURS: Record<number, readonly [number, number]> = {
  0: [14, 23], 1: [9, 23], 2: [9, 23], 3: [9, 23], 4: [9, 23], 5: [9, 23], 6: [14, 23],
};

const LIMA_OFFSET_MS = 5 * 3600_000;

/** Días sin atención (descanso, feriado): horas en punto, hora de Perú. Toda la web lo anuncia desde el día en que empieza
 *  (components/layout/BreakBar.tsx) y se quita solo al terminar. El nuevo va al final. Los mismos en back/src/lib/hours.js. */
export interface Break { from: number; to: number }
export const BREAKS: readonly Break[] = [
  { from: Date.parse("2026-12-24T22:00:00-05:00"), to: Date.parse("2026-12-26T14:00:00-05:00") },
  { from: Date.parse("2026-12-31T21:00:00-05:00"), to: Date.parse("2027-01-02T14:00:00-05:00") },
];

/** El descanso en curso, o null. */
export const breakAt = (ms: number): Break | null => BREAKS.find((b) => ms >= b.from && ms < b.to) ?? null;

const DAY_MS = 86_400_000;
const limaDay = (ms: number) => Math.floor((ms - LIMA_OFFSET_MS) / DAY_MS);

/** Desde cuándo se anuncia un descanso: las 0:00 (Lima) del día en que empieza. */
export const announcedFrom = (b: Break) => limaDay(b.from) * DAY_MS + LIMA_OFFSET_MS;
/** El descanso que empieza hoy más tarde (hoy se cierra antes), o null. */
export const breakSoon = (ms: number): Break | null => BREAKS.find((b) => ms >= announcedFrom(b) && ms < b.from) ?? null;

/** Día de la semana y hora en Lima para un instante (ms). */
export function limaClock(ms: number) {
  const d = new Date(ms - LIMA_OFFSET_MS);
  return { day: d.getUTCDay(), hour: d.getUTCHours() };
}

export function isOpenAt(ms: number): boolean {
  const { day, hour } = limaClock(ms);
  const [open, close] = HOURS[day];
  return hour >= open && hour < close && !breakAt(ms);
}

/** Hora de cierre de hoy: la de siempre, o antes si hoy empieza un descanso. */
export function closingHour(ms: number): number {
  const soon = breakSoon(ms), close = HOURS[limaClock(ms).day][1];
  return soon ? Math.min(close, limaClock(soon.from).hour) : close;
}

export interface NextOpening { inDays: number; day: number; hour: number }

/** Próxima apertura: hoy más tarde, mañana o el día que toque. */
export function nextOpening(ms: number): NextOpening {
  const today = limaDay(ms);
  const label = (at: number): NextOpening => ({ inDays: limaDay(at) - today, ...limaClock(at) });
  // Un descanso que termina con la tienda en horario: se abre a esa hora.
  const back = breakAt(ms)?.to;
  if (back && isOpenAt(back)) return label(back);
  for (let k = 0; ; k++) {
    const start = (today + k) * DAY_MS + LIMA_OFFSET_MS + HOURS[(limaClock(ms).day + k) % 7][0] * 3600_000;
    if (start <= ms) continue; // la apertura de hoy ya pasó
    const at = breakAt(start)?.to ?? start;
    if (isOpenAt(at)) return label(at);
  }
}

const DAY_ES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DAY_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hourLabel = (h: number, EN: boolean) => `${h % 12 || 12}:00 ${EN ? (h < 12 ? "AM" : "PM") : (h < 12 ? "a. m." : "p. m.")}`;

/** "hoy a las 2:00 p. m." · "mañana a las 9:00 a. m." · "el lunes a las 9:00 a. m." */
export function openingLabel(n: NextOpening, EN: boolean): string {
  const when = n.inDays === 0 ? (EN ? "today" : "hoy")
    : n.inDays === 1 ? (EN ? "tomorrow" : "mañana")
    : (EN ? `on ${DAY_EN[n.day]}` : `el ${DAY_ES[n.day]}`);
  return EN ? `${when} at ${hourLabel(n.hour, true)}` : `${when} a las ${hourLabel(n.hour, false)}`;
}

const MONTH_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];
const MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "9:00 p. m.", sin que se parta. */
export const hourText = (ms: number, EN: boolean) => hourLabel(limaClock(ms).hour, EN).replaceAll(" ", "\u00A0");

/** Con la fecha, para que no haya duda: "sábado 26 de diciembre a las 2:00 p. m." (los espacios de la hora no se parten). */
export function dateLabel(ms: number, EN: boolean): string {
  const d = new Date(ms - LIMA_OFFSET_MS), { day } = limaClock(ms), at = hourText(ms, EN);
  return EN ? `${DAY_EN[day]}, ${MONTH_EN[d.getUTCMonth()]} ${d.getUTCDate()} at ${at}` : `${DAY_ES[day]} ${d.getUTCDate()} de ${MONTH_ES[d.getUTCMonth()]} a las ${at}`;
}

/** El descanso, dicho entero. `soon`: es hoy, pero aún no empieza. */
export function breakText(b: Break, soon: boolean, EN: boolean): string {
  const to = dateLabel(b.to, EN);
  if (!soon) return EN ? `We're taking a break: no service from ${dateLabel(b.from, true)} to ${to} (Peru time).`
    : `Estamos de descanso: no habrá atención del ${dateLabel(b.from, false)} al ${to} (hora de Perú).`;
  // Con el día y su número: en otro país «hoy» y «mañana» pueden ser otros.
  const name = (ms: number) => `${(EN ? DAY_EN : DAY_ES)[limaClock(ms).day]} ${new Date(ms - LIMA_OFFSET_MS).getUTCDate()}`;
  const off = limaDay(b.to) - limaDay(b.from) === 2 ? name(b.from + DAY_MS) : ""; // un solo día entero sin atención
  return EN ? `Today, ${name(b.from)}, we're open until ${hourText(b.from, true)}. ${off ? `We're closed on ${off} and` : "Then we take a break and we're"} back on ${to} (Peru time).`
    : `Hoy, ${name(b.from)}, atendemos hasta las ${hourText(b.from, false)} ${off ? `El ${off} no habrá atención` : "Después descansamos"} y volvemos el ${to} (hora de Perú).`;
}

/** El horario en una línea. */
export const hoursText = (EN: boolean) => EN
  ? "Mon–Fri 9:00 AM – 11:00 PM · Sat–Sun 2:00 PM – 11:00 PM (Peru time)"
  : "Lun–Vie 9:00 a. m. – 11:00 p. m. · Sáb–Dom 2:00 p. m. – 11:00 p. m. (hora de Perú)";

// ── Frases para cuando estamos cerrados ──────────────────────────────────────
// Cortas, con cariño y sin prometer nada. Cada aviso que se muestra toma la siguiente de la lista
// (ver useServiceHours → useFunnyTicket), así que no se repiten seguidas.
export type ClosedMoment = "night" | "dawn" | "weekendMorning" | "rest";

export function closedMoment(ms: number): ClosedMoment {
  if (breakAt(ms)) return "rest";
  const { day, hour } = limaClock(ms);
  if (hour >= 23 || hour < 3) return "night";
  if (hour < 9) return "dawn";
  return (day === 0 || day === 6) ? "weekendMorning" : "dawn";
}

type Line = readonly [es: string, en: string];

const LINES: Record<ClosedMoment, readonly Line[]> = {
  night: [
    ["El admin dijo «una partida más y me duermo»… hace dos horas. Quizás te atiende. 🌙", "The admin said “one more match and I’m off to bed”… two hours ago. You might get lucky. 🌙"],
    ["A esta hora el admin suele estar en ranked. Si gana, capaz te atiende de lo feliz. 🏆", "At this hour the admin is usually playing ranked. If they win, they might serve you out of pure joy. 🏆"],
    ["El admin es medio vicio: a veces sigue despierto y atiende. Cruza los dedos. 🤞", "The admin is a bit of a gaming addict: sometimes still awake and serving. Fingers crossed. 🤞"],
    ["Si el admin pierde la última partida, no se duerme de la cólera y te atiende. 😤", "If the admin loses the last match, they’re too mad to sleep — and they serve you. 😤"],
    ["Turno nocturno no oficial: depende de si el admin tiene sueño o una partida pendiente. 🦉", "Unofficial night shift: depends on whether the admin is sleepy or has a match pending. 🦉"],
    ["El admin está en cola para dormir. A veces se le cae la cola y vuelve. 🛌", "The admin is queued up for sleep. Sometimes the queue drops and they come back. 🛌"],
    ["El admin prometió dormir temprano. Spoiler: casi nunca cumple. 🙃", "The admin promised to go to bed early. Spoiler: they almost never do. 🙃"],
  ],
  dawn: [
    ["El admin está durmiendo… o soñando con skins. Te atendemos apenas despierte. 😴", "The admin is sleeping… or dreaming about skins. We’ll get to you as soon as they wake up. 😴"],
    ["A esta hora hasta el admin duerme (casi siempre). ☕", "At this hour even the admin sleeps (almost always). ☕"],
    ["Si el admin está despierto a esta hora, no preguntes por qué. Solo acepta tu suerte. 🍀", "If the admin is awake at this hour, don’t ask why. Just accept your luck. 🍀"],
    ["El admin está cargando al 3 %. Necesita café antes de atender. ☕", "The admin is charging at 3%. Coffee first, orders next. ☕"],
    ["Madrugada: el admin está en modo hibernación. Despierta y tu pedido es lo primero. 🐻", "Early hours: the admin is hibernating. Your order is first thing when they wake up. 🐻"],
    ["El gallo todavía no canta y el admin todavía no se conecta. 🐓", "The rooster hasn’t crowed and the admin hasn’t logged in yet. 🐓"],
  ],
  weekendMorning: [
    ["Fin de semana: el admin se merece dormir hasta tarde (anoche jugó hasta tarde). 😴", "Weekend: the admin deserves a lie-in (they played until late last night). 😴"],
    ["Mañana de fin de semana: el admin está desayunando… o jugando en pijama. 🥞", "Weekend morning: the admin is having breakfast… or gaming in pajamas. 🥞"],
    ["Si el admin se levanta temprano, te atiende antes. Pero es fin de semana… 🙃", "If the admin gets up early, you’ll be served sooner. But it’s the weekend… 🙃"],
    ["Fin de semana = admin en modo pijama hasta las 2:00 p. m. 🛋️", "Weekend = admin in pajama mode until 2:00 PM. 🛋️"],
    ["El admin está en su desayuno de campeón. Con suerte revisa el celular entre bocado y bocado. 🍳", "The admin is having a champion’s breakfast. With luck, they’ll check their phone between bites. 🍳"],
  ],
  // De descanso no hay «quizás te atiende»: ANYTIME no entra.
  rest: [
    ["El admin entró en modo descanso. Hasta los NPC tienen día libre. 😴", "The admin is in rest mode. Even NPCs get a day off. 😴"],
    ["Hoy el admin recarga su propia energía. Vuelve con la batería al 100 %. 🔋", "Today the admin is topping up their own energy. Back at 100%. 🔋"],
    ["El admin puso la partida en pausa para estar con los suyos. 💜", "The admin paused the match to spend time with loved ones. 💜"],
    ["Hasta los jefes finales descansan. El admin también. 🛌", "Even final bosses rest. So does the admin. 🛌"],
    ["El admin salió del lobby a descansar. Tu pedido se queda guardando sitio. 🎮", "The admin left the lobby to rest. Your order is keeping its spot. 🎮"],
  ],
};

const ANYTIME: readonly Line[] = [
  ["Si tienes suerte, el admin sigue conectado. Nunca se sabe. 🍀", "If you’re lucky, the admin is still online. You never know. 🍀"],
  ["Probabilidad de que el admin aparezca: baja, pero no cero. 🎲", "Chances the admin shows up: low, but not zero. 🎲"],
  ["El admin está AFK… o eso dice su estado. 👀", "The admin is AFK… or so their status says. 👀"],
  ["Nuestro admin es como un drop legendario: raro, pero aparece. ✨", "Our admin is like a legendary drop: rare, but it happens. ✨"],
  ["Si te atendemos antes, fue pura suerte (y un admin que no sabe desconectarse). 😅", "If we serve you sooner, it was pure luck (and an admin who can’t log off). 😅"],
  ["Estamos cerrados, pero el admin tiene notificaciones y poca fuerza de voluntad. 📱", "We’re closed, but the admin has notifications on and little willpower. 📱"],
  ["Si el admin se conecta, tu pedido sale ya. Si no, a primera hora. Trato justo. 🤝", "If the admin logs in, your order goes out now. If not, first thing. Fair deal. 🤝"],
];

/** Frase graciosa para este momento. `ticket` elige cuál (cada aviso usa uno distinto). */
export function funnyLine(moment: ClosedMoment, EN: boolean, ticket: number): string {
  const list = moment === "rest" ? LINES.rest : [...LINES[moment], ...ANYTIME];
  const [es, en] = list[Math.abs(ticket) % list.length];
  return EN ? en : es;
}
