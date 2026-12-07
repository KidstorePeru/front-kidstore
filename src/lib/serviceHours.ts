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

/** Día de la semana y hora en Lima para un instante (ms). */
export function limaClock(ms: number) {
  const d = new Date(ms - LIMA_OFFSET_MS);
  return { day: d.getUTCDay(), hour: d.getUTCHours() };
}

export function isOpenAt(ms: number): boolean {
  const { day, hour } = limaClock(ms);
  const [open, close] = HOURS[day];
  return hour >= open && hour < close;
}

export interface NextOpening { inDays: number; day: number; hour: number }

/** Próxima apertura: hoy más tarde, mañana o el día que toque. */
export function nextOpening(ms: number): NextOpening {
  const { day, hour } = limaClock(ms);
  for (let k = 0; k < 8; k++) {
    const d = (day + k) % 7;
    if (k === 0 && hour >= HOURS[d][0]) continue; // la apertura de hoy ya pasó
    return { inDays: k, day: d, hour: HOURS[d][0] };
  }
  const d = (day + 1) % 7;
  return { inDays: 1, day: d, hour: HOURS[d][0] };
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

/** El horario en una línea. */
export const hoursText = (EN: boolean) => EN
  ? "Mon–Fri 9:00 AM – 11:00 PM · Sat–Sun 2:00 PM – 11:00 PM (Peru time)"
  : "Lun–Vie 9:00 a. m. – 11:00 p. m. · Sáb–Dom 2:00 p. m. – 11:00 p. m. (hora de Perú)";

// ── Frases para cuando estamos cerrados ──────────────────────────────────────
// Cortas, con cariño y sin prometer nada. Cada aviso que se muestra toma la siguiente de la lista
// (ver useServiceHours → useFunnyTicket), así que no se repiten seguidas.
export type ClosedMoment = "night" | "dawn" | "weekendMorning";

export function closedMoment(ms: number): ClosedMoment {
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
  const list = [...LINES[moment], ...ANYTIME];
  const [es, en] = list[Math.abs(ticket) % list.length];
  return EN ? en : es;
}
