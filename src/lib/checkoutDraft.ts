// Borrador de la compra (dic 2026). En el celular el cliente sale a Yape para pagar y el teléfono puede descargar la
// pestaña: al volver, todo sigue ahí (contacto, método, ventana de pago abierta y captura). Vive en sessionStorage: solo
// en esta pestaña, y se borra al terminar el pedido. Aquí nunca se guardan contraseñas.
//
// También guarda el número y la clave de cada pedido. No cambian entre reintentos: si se cortó la respuesta y el pedido
// ya había entrado, el servidor reconoce el mismo número y no crea otro.
import type { CartItem } from "@/context/CartContext";
import { cleanCart } from "@/lib/cartRefresh";
import type { PreparedProof } from "@/lib/paymentProof";

export interface Contact { name: string; email: string; phone: string }
/** null = no lo tocó: se muestra el dato de su cuenta. */
export type ContactDraft = { [K in keyof Contact]: string | null };
/** Lo que se está pagando, congelado al abrir la ventana de pago. */
export interface Paying { method: string; contact: Contact; items: CartItem[]; total: number; number: string; key: string; at: number }

interface OrderIds { sig: string; number: string; key: string; at: number }
interface Draft { contact?: Partial<ContactDraft>; method?: string; ids?: OrderIds; paying?: Paying | null; sent?: { path: string; at: number } }

const KEY = "kidstore_checkout";
const PROOF_KEY = "kidstore_checkout_proof";
/** Pasado este tiempo es otra compra: número nuevo y la ventana de pago no se reabre sola. */
const MAX_AGE = 6 * 3_600_000;

// Sin sessionStorage (algunos navegadores dentro de otras apps) el borrador dura lo que la página.
let memory: Draft | null = null;

export function readDraft(): Draft {
  if (memory) return memory;
  try {
    const d = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Draft | null;
    return d && typeof d === "object" ? d : {};
  } catch { return {}; }
}

export function saveDraft(patch: Partial<Draft>) {
  const next = { ...readDraft(), ...patch };
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); memory = null; } catch { memory = next; }
}

/** Pedido enviado: se borra todo. Solo queda el enlace a su página (`sent`), por si vuelve atrás y ve el carrito vacío. */
export function clearDraft(sent?: string) {
  memory = null;
  try { sessionStorage.removeItem(KEY); sessionStorage.removeItem(PROOF_KEY); } catch { /* sin almacenamiento */ }
  if (sent) saveDraft({ sent: { path: sent, at: Date.now() } });
}

/** Página del último pedido enviado desde esta pestaña, si es reciente. */
export function lastSent(): string | null {
  const s = readDraft().sent, age = Date.now() - Number(s?.at);
  return s && age >= 0 && age < MAX_AGE && typeof s.path === "string" && s.path.startsWith("/mi-pedido?") ? s.path : null;
}

export function contactDraft(): ContactDraft {
  const c = readDraft().contact;
  const text = (v: unknown) => (typeof v === "string" ? v : null);
  return { name: text(c?.name), email: text(c?.email), phone: text(c?.phone) };
}

/** La ventana de pago que quedó abierta, si es reciente y está completa. */
export function openPayment(): Paying | null {
  const p = readDraft().paying;
  const age = Date.now() - Number(p?.at);
  if (!p || !(age >= 0 && age < MAX_AGE) || !(p.total > 0) || typeof p.method !== "string") return null;
  const c = p.contact, items = cleanCart(p.items);
  if (!items.length || ![c?.name, c?.email, c?.phone, p.number, p.key].every((v) => typeof v === "string" && v)) return null;
  return { ...p, items };
}

// Clave secreta de cada compra: si un reintento llega como "pedido ya registrado"
// (se cortó la respuesta), solo con ella el servidor devuelve el enlace del pedido.
function genCheckoutKey() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

function genOrderNumber() {
  // Cabe en INTEGER de Postgres (< 2.147e9) y con colisión prácticamente nula:
  // ventana de timestamp (~2.7 h de resolución) × 100 + 2 dígitos aleatorios.
  // El aleatorio de 6 dígitos anterior chocaba entre clientes con ~1100 pedidos.
  return String((Date.now() % 10_000_000) * 100 + Math.floor(Math.random() * 100));
}

/** Número y clave del pedido `sig` (carrito + método + total + correo): los mismos mientras nada de eso cambie. */
export function orderIds(sig: string): OrderIds {
  const old = readDraft().ids;
  if (old?.sig === sig && old.number && old.key && Date.now() - old.at < MAX_AGE) return old;
  const ids = { sig, number: genOrderNumber(), key: genCheckoutKey(), at: Date.now() };
  saveDraft({ ids });
  return ids;
}

/** La captura va aparte: pesa más y, si no cabe, no se pierde lo demás. `paidFor` = método + monto que se ven en ella. */
export function saveProof(paidFor: string, proof: PreparedProof | null) {
  try {
    if (proof) sessionStorage.setItem(PROOF_KEY, JSON.stringify({ paidFor, data: proof.data, bytes: proof.bytes }));
    else sessionStorage.removeItem(PROOF_KEY);
  } catch { try { sessionStorage.removeItem(PROOF_KEY); } catch { /* sin almacenamiento */ } }
}

export function readProof(paidFor: string): PreparedProof | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(PROOF_KEY) ?? "null");
    if (p?.paidFor !== paidFor || typeof p.data !== "string" || !/^[A-Za-z0-9+/=]+$/.test(p.data)) return null;
    return { data: p.data, bytes: Number(p.bytes) || 0, preview: `data:image/jpeg;base64,${p.data}` };
  } catch { return null; }
}
