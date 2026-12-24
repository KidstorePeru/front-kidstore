import { KNOWS_PASSWORD } from "./auditText";
import { proxyToBackend } from "./backend";

// Correo al dueño (lo manda el back): entró un equipo nuevo, o alguien agotó los intentos. Va aparte: si el back no
// responde, el acceso sigue igual. Lo de «bloqueado», como mucho una vez por hora. Aparte, cada uno con su hora, los dos que piden
// cambiar la contraseña ya: "knows", quien probaba códigos la puso bien; "inside", ya estaba dentro, con una sesión abierta.
const ALERT_GAP_MS = 60 * 60_000;
const shared = globalThis as typeof globalThis & { __ksBlockedAlertAt?: number; __ksStolenAlertAt?: number; __ksInsideAlertAt?: number };
export function alertOwner(kind: "login" | "blocked", ip: string, device: string, how?: "knows" | "inside") {
  if (kind === "blocked") {
    const gap = how === "knows" ? "__ksStolenAlertAt" : how === "inside" ? "__ksInsideAlertAt" : "__ksBlockedAlertAt";
    if (Date.now() - (shared[gap] ?? 0) < ALERT_GAP_MS) return;
    shared[gap] = Date.now();
  }
  const body = { kind, ip, device: how === "knows" ? device + KNOWS_PASSWORD : device, ...(how === "knows" ? { knowsPassword: true } : how === "inside" ? { inside: true } : {}) };
  proxyToBackend("/admin/login-alert", { method: "POST", admin: true, body, timeoutMs: 10_000 }).catch(() => {});
}
