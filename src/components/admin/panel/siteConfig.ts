// Guardar un interruptor de la tienda (qué se muestra, cobro con captura): PUT /admin/site-config, una clave cada vez.
export async function saveSwitch(key: string, value: boolean): Promise<true | string> {
  try {
    const res = await fetch("/api/admin-site-config", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key, value }) });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json?.success) return true;
    const raw = String(json?.error || `Error ${res.status}`);
    return /fetch failed|network|ECONNREFUSED|timeout|abort/i.test(raw) ? "No se pudo conectar con el servidor. Inténtalo de nuevo." : raw;
  } catch { return "No se pudo conectar con el servidor. Inténtalo de nuevo."; }
}
