// Rescate cuando la página falla por algo dañado en lo que guarda el navegador (carrito, deseos, avisos…).

const isList = (v: unknown) =>
  Array.isArray(v) && v.every((i) => !!i && typeof i === "object" && typeof i.slug === "string" && typeof i.name === "string");
const isRecord = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);

/** Forma que debe tener lo guardado; lo que no cumple está dañado. */
const JSON_KEYS: Record<string, (v: unknown) => boolean> = {
  kidstore_cart: isList, kidstore_cart_removed: isList, kidstore_wishlist: isList,
  kidstore_visibility: isRecord, kidstore_session: isRecord,
};
/** Nunca se borran si están sanos: la sesión y lo que la persona eligió a mano. */
const KEEP = /^kidstore_(session|token|avatar|admin|lang|currency|theme|reset)/;

function damaged(key: string): boolean {
  const ok = JSON_KEYS[key];
  if (!ok) return false;
  try { return !ok(JSON.parse(localStorage.getItem(key) ?? "null")); } catch { return true; }
}

/** Quita solo lo dañado. Si nada parece dañado, quita todo lo de la tienda menos la sesión y las preferencias. */
export function clearSavedData() {
  try {
    const keys = Object.keys(localStorage).filter((k) => /^(kidstore_|ks_)/.test(k));
    const broken = keys.filter(damaged);
    (broken.length ? broken : keys.filter((k) => !KEEP.test(k))).forEach((k) => localStorage.removeItem(k));
  } catch { /* sin almacenamiento */ }
}
