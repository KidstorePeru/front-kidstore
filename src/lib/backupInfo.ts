// Respaldos de la base de datos (Panel → Seguridad): qué se le dice al dueño según lo que cuenta GET /admin/backups.
import { time, when } from "./limaTime";
import { isNewDay } from "./orderChat";

export interface Backup {
  id: number; day: string; at: string; auto: boolean; status: "running" | "ok" | "failed";
  size: number | null; orders: number | null; users: number | null; error: string | null;
  /** Se cifró con una clave anterior: el código de recuperación de ahora no lo abre. */
  otherKey?: boolean;
}
export interface BackupState {
  config: { ready: boolean; storage: boolean; key: "ok" | "missing" | "short" };
  backups: Backup[]; last: Backup | null; running: { id: number; at: string; step: "read" | "save" | "check" | null } | null;
  /** Desde cuándo toca el próximo automático (el servidor lo mira cada 10 minutos). null = sin configurar. */
  next: string | null;
  /** Cambió la clave y nadie ha visto todavía el código de recuperación nuevo. */
  newCode: boolean;
}

export const LATE_MS = 36 * 3_600_000;
const STEP = { read: "Leyendo los datos…", save: "Guardando el archivo…", check: "Comprobando que se puede abrir…" };
export const stepText = (step: "read" | "save" | "check" | null) => (step ? STEP[step] : "Haciendo el respaldo…");

const count = (n: number, one: string, many: string) => `${n.toLocaleString("es-PE")} ${n === 1 ? one : many}`;
const inside = (b: Backup) => (b.orders === null || b.users === null ? "" : `${count(b.orders, "pedido", "pedidos")} y ${count(b.users, "cliente", "clientes")}`);

export const sizeText = (bytes: number | null) =>
  bytes === null ? "" : bytes < 1024 ** 2 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;

/** Qué pasa después de un fallo: solo se promete lo que el servidor va a hacer. */
function then({ last, next, running }: BackupState, now: number): string {
  if (running) return "Ahora mismo se está haciendo otro.";
  if (!next) return "";
  const today = new Date(now).toISOString(), minutes = Math.ceil((Date.parse(next) - now) / 600_000) * 10;
  if (minutes <= 40) return `Se vuelve a intentar solo en unos ${Math.max(10, minutes)} minutos.`;
  if (!isNewDay(today, next)) return `Se vuelve a intentar solo hoy, desde las ${time(next)}`;
  return last && !isNewDay(last.at, today) ? `El próximo se hace solo mañana, desde las ${time(next)}` : `Hoy ya no se intenta más: sigue solo mañana, desde las ${time(next)}, o hazlo tú ahora.`;
}

export interface BackupInfo { tone: "ok" | "warn" | "danger" | "info"; pill: string; title: string; text: string }
/** Verde si está al día, ámbar si pasaron más de 36 h, rojo si falló el último intento o falta configurar. */
export function backupInfo(state: BackupState, now = Date.now()): BackupInfo {
  const { config, backups, last, running } = state;
  const good = last && `El último bueno es de ${when(last.at, now)}`; // termina en «a. m.»: sin otro punto
  if (!config.ready) return { tone: "danger", pill: "Sin configurar", title: "Falta configurar los respaldos", text: `Ahora no se está guardando ninguna copia.${good ? ` ${good}` : ""}` };
  const tried = backups.find((b) => b.status !== "running");
  if (tried?.status === "failed") {
    return { tone: "danger", pill: "Falló", title: `Falló el último intento: ${when(tried.at, now)}`, text: [tried.error ?? "No se pudo hacer el respaldo.", good ?? "Todavía no hay ninguno bueno.", then(state, now)].filter(Boolean).join(" ") };
  }
  if (!last) {
    return running
      ? { tone: "info", pill: "En marcha", title: "Se está haciendo el primer respaldo", text: "Puedes seguir usando el panel." }
      : { tone: "warn", pill: "Falta el primero", title: "Todavía no hay ningún respaldo", text: "El primero se hace solo, desde las 4:00 a. m. También puedes hacerlo ahora." };
  }
  const title = `Último respaldo: ${when(last.at, now)}`, data = [inside(last), "comprobado"].filter(Boolean).join(" · "), age = now - Date.parse(last.at);
  if (age > LATE_MS) {
    const days = Math.floor(age / 86_400_000);
    return { tone: "warn", pill: "Atrasado", title, text: `${data[0].toUpperCase()}${data.slice(1)}. Pasaron ${days < 2 ? "más de 36 horas" : `${days} días`} sin uno nuevo: haz uno ahora.` };
  }
  return { tone: "ok", pill: "Al día", title, text: `${data[0].toUpperCase()}${data.slice(1)}` };
}
