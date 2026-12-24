/** ¿Ya venció la sesión guardada? La fecha va dentro del propio token (sin firma que comprobar aquí: solo evita mostrar
 *  una cuenta abierta que el servidor ya no acepta). Si no se entiende, decide el servidor. */
export function tokenExpired(token: string, now = Date.now()): boolean {
  try {
    const { exp } = JSON.parse(atob(token.split(".")[0].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: unknown };
    return typeof exp === "number" && exp < now;
  } catch { return false; }
}
