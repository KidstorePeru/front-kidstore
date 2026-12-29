// Guardar un interruptor de la tienda (qué se muestra, cobro con captura): PUT /admin/site-config, una clave cada vez.
import { adminFetch } from "./api";
import { ask } from "./ask";

export async function saveSwitch(key: string, value: boolean): Promise<true | string> {
  try {
    const res = await adminFetch("/api/admin-site-config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.success) return true;
    const raw = String(json?.error || `Error ${res.status}`);
    return /fetch failed|network|ECONNREFUSED|timeout|abort/i.test(raw) ? "No se pudo conectar con el servidor. Inténtalo de nuevo." : raw;
  } catch { return "No se pudo conectar con el servidor. Inténtalo de nuevo."; }
}

/** ¿Se puede encender TikTok? Sin el código de 6 cifras el panel no manda ningún QR (api/admin-orders/[id]/tiktok) y un pedido
 *  ya pagado se quedaría sin entregar. En desarrollo no hace falta. `onSecurity`: lleva a la pestaña donde se activa. */
export async function canSellTiktok(onSecurity: () => void): Promise<boolean> {
  if (process.env.NODE_ENV !== "production") return true;
  const res = await adminFetch("/api/admin-security", { timeoutMs: 20_000 }).catch(() => null), json = res?.ok ? await res.json().catch(() => null) : null;
  if (res?.status === 401) return false; // sesión cerrada: va a la entrada
  if (json?.totp === "on") return true;
  if (json?.totp) {
    if (await ask({ title: "Primero activa el código de 6 cifras", confirm: "Abrir Seguridad", cancel: "Ahora no",
      body: "TikTok sigue oculto. Sus monedas se entregan mandando un QR desde el panel, y por seguridad no sale ninguno sin la verificación en dos pasos: quien ya pagó se quedaría esperando.\n\nActívala en Seguridad y después enciende TikTok aquí." })) onSecurity();
    return false;
  }
  return !!(await ask({ title: "No pudimos ver si tienes el código de 6 cifras", tone: "danger", confirm: "Ya está activo: encender",
    body: "Sin la verificación en dos pasos, el panel no manda el QR de TikTok y quien ya pagó se quedaría esperando. Enciéndelo solo si ya la ves «Activa» en Seguridad." }));
}
