// Libro de Reclamaciones (dic 2026): tipos, textos y revisión del formulario.
// Las reglas son las mismas de back/src/lib/complaints.js (el servidor vuelve a comprobarlas): si cambias una, cambia la otra.
import { amountText } from "./money";

export type ComplaintKind = "reclamo" | "queja";
export interface Person { name: string; address: string; phone: string; email: string }
export interface Supplier { name: string; ruc: string; address: string }
export interface Complaint {
  id: string; number: number; code: string; book: string; kind: ComplaintKind; lang: "ES" | "EN"; createdAt: string;
  supplier: Supplier;
  consumer: Person & { docType: string; docNumber: string };
  minor: boolean; guardian: Person | null;
  item: { type: "producto" | "servicio"; description: string; orderRef: string; amount: number | null; currency: "PEN" | "USD" };
  detail: string; request: string; replyVia: "email" | "letter";
  reply: string | null; repliedAt: string | null;
}

export const DOC_TYPES = ["DNI", "CE", "Pasaporte", "RUC", "Otro"] as const;
export const REPLY_DAYS = 15;
export const LIMITS = { detail: 3000, request: 1500, description: 300 } as const;

/** Lo que se escribe en el formulario (todo texto hasta enviarlo). */
export interface ComplaintForm {
  kind: ComplaintKind | "";
  name: string; docType: string; docNumber: string; address: string; phone: string; email: string;
  minor: boolean; gName: string; gAddress: string; gPhone: string; gEmail: string;
  itemType: "producto" | "servicio"; itemDescription: string; orderRef: string; amount: string; currency: "PEN" | "USD";
  detail: string; request: string; replyVia: "email" | "letter"; accept: boolean;
}
export const EMPTY_FORM: ComplaintForm = {
  kind: "", name: "", docType: "DNI", docNumber: "", address: "", phone: "", email: "",
  minor: false, gName: "", gAddress: "", gPhone: "", gEmail: "",
  itemType: "producto", itemDescription: "", orderRef: "", amount: "", currency: "PEN",
  detail: "", request: "", replyVia: "email", accept: false,
};

// Borrador: lo escrito se guarda solo en esta pestaña y unas horas, por si la página se recarga antes de enviarlo.
// La casilla de conformidad no se guarda: se marca al leer la hoja completa.
const DRAFT_KEY = "kidstore_libro_borrador";
const DRAFT_MS = 6 * 3600_000;
type Draft = Partial<Omit<ComplaintForm, "accept">>;

export function readDraft(): Draft | null {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "null") as { at: number; form: Record<string, unknown> } | null;
    if (!d || Date.now() - d.at > DRAFT_MS) { clearDraft(); return null; }
    // Solo los campos que existen hoy y con el tipo que toca.
    const form = Object.fromEntries(Object.entries(d.form).filter(([k, v]) => k !== "accept" && typeof v === typeof EMPTY_FORM[k as keyof ComplaintForm])) as Draft;
    return Object.values(form).some((v) => v !== "" && v !== false) ? form : null;
  } catch { return null; }
}
export function saveDraft({ accept, ...form }: Partial<ComplaintForm>) {
  void accept;
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ at: Date.now(), form })); } catch { /* sin almacenamiento: no hay borrador */ }
}
export function clearDraft() {
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* igual */ }
}

/** RUC peruano: 11 números y el último es el dígito verificador (módulo 11). */
export function validRuc(ruc: string): boolean {
  if (!/^(10|15|16|17|20)\d{9}$/.test(ruc)) return false;
  const sum = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2].reduce((n, w, i) => n + w * Number(ruc[i]), 0);
  return (11 - (sum % 11)) % 10 === Number(ruc[10]);
}
// Marcas invisibles que se pegan al copiar un número de WhatsApp o de Contactos.
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const tidy = (v: string) => v.replace(INVISIBLE, "").trim();
export function validDoc(type: string, raw: string): boolean {
  // Se escriba con espacios, puntos («12.345.678») o, en DNI y RUC, guiones: es el mismo número.
  const n = tidy(raw).toUpperCase().replace(type === "DNI" || type === "RUC" ? /[\s.-]/g : /[\s.]/g, "");
  if (type === "DNI") return /^\d{8}$/.test(n);
  if (type === "RUC") return validRuc(n);
  return /^[A-Z0-9-]{4,20}$/.test(n);
}
const EMAIL_RE = /^[a-z0-9_%+&'-]+(\.[a-z0-9_%+&'-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]([a-z0-9-]*[a-z0-9])$/i;
const okEmail = (v: string) => tidy(v).length <= 120 && EMAIL_RE.test(tidy(v));
const okPhone = (v: string) => /^[+(\d][\d\s()+.-]{5,19}$/.test(tidy(v)) && v.replace(/\D/g, "").length >= 6;
const len = (v: string) => v.trim().length;

/** «19,90», «S/ 19.90», «19.90 soles» o «1,250.50» → número. Lo que no sea UN monto claro («2 x 19.90») → null. */
export function parseAmount(raw: string): number | null {
  const v = tidy(raw)
    .replace(/^(s\/\s?\.?|us\$|\$|usd|pen)\s*/i, "")
    .replace(/[\s.,]*(soles|sol|d[oó]lares|d[oó]lar|usd|pen)?[\s.,]*$/i, "")
    .replace(/(\d)\s(?=\d{3}(\D|$))/g, "$1"); // «1 250.50»
  if (/^[.,]\d{1,2}$/.test(v)) return Number(`0.${v.slice(1)}`);
  const m = v.match(/^([1-9]\d{0,2}([.,])\d{3}(?:\2\d{3})*|\d+)(?:[.,](\d{1,2}))?$/);
  if (!m) return null;
  const n = Number(`${m[1].replace(/[.,]/g, "")}.${m[3] ?? "0"}`);
  return n <= 100_000 ? n : null;
}

/** Moneda que el cliente escribió junto al monto («US$ 4.99», «19 soles»), para poner el selector igual. */
export const typedCurrency = (raw: string): "PEN" | "USD" | null =>
  /\$|usd|d[oó]lar/i.test(raw) ? "USD" : /s\/|sol|pen/i.test(raw) ? "PEN" : null;

export type FormErrors = Partial<Record<keyof ComplaintForm, string>>;

/** Qué falta o está mal, en el orden del formulario. Vacío = se puede enviar. */
export function checkForm(f: ComplaintForm, EN = false): FormErrors {
  const e: FormErrors = {};
  const need = (k: keyof ComplaintForm, ok: boolean, es: string, en: string) => { if (!ok) e[k] = EN ? en : es; };
  need("kind", f.kind !== "", "Elige si es un reclamo o una queja", "Choose complaint or grievance");
  need("name", len(f.name) >= 3, "Escribe tu nombre completo", "Enter your full name");
  need("docNumber", validDoc(f.docType, f.docNumber),
    f.docType === "DNI" ? "El DNI tiene 8 números" : f.docType === "RUC" ? "Revisa el RUC: son 11 números" : "Escribe tu número de documento: solo letras, números y guiones",
    f.docType === "DNI" ? "A DNI has 8 digits" : f.docType === "RUC" ? "Check the RUC: it has 11 digits" : "Enter your document number: letters, digits and hyphens only");
  need("address", len(f.address) >= 5, "Escribe tu domicilio", "Enter your address");
  need("phone", okPhone(f.phone), "Escribe un teléfono válido", "Enter a valid phone number");
  need("email", okEmail(f.email), "Escribe un correo válido", "Enter a valid email");
  if (f.minor) {
    need("gName", len(f.gName) >= 3, "Escribe su nombre completo", "Enter their full name");
    need("gAddress", len(f.gAddress) >= 5, "Escribe su domicilio", "Enter their address");
    need("gPhone", okPhone(f.gPhone), "Escribe un teléfono válido", "Enter a valid phone number");
    need("gEmail", okEmail(f.gEmail), "Escribe un correo válido", "Enter a valid email");
  }
  // Una queja puede ser solo por la atención: ahí el producto y el monto son opcionales.
  if (f.kind !== "queja") need("itemDescription", len(f.itemDescription) >= 3, "Di qué compraste", "Tell us what you bought");
  if (f.kind !== "queja" || f.amount.trim()) need("amount", parseAmount(f.amount) !== null, "Escribe el monto, por ejemplo 19.90", "Enter the amount, for example 19.90");
  need("detail", len(f.detail) >= 10, "Cuéntanos qué pasó", "Tell us what happened");
  need("request", len(f.request) >= 5, "Dinos qué solución pides", "Tell us what you're asking for");
  need("accept", f.accept, "Marca la casilla para registrar tu hoja", "Tick the box to file your sheet");
  return e;
}

/** Cuerpo de POST /complaints. */
export function toPayload(f: ComplaintForm, requestId: string, lang: "ES" | "EN") {
  return {
    requestId, lang, kind: f.kind, accept: f.accept,
    consumer: { name: f.name, docType: f.docType, docNumber: tidy(f.docNumber), address: f.address, phone: tidy(f.phone), email: tidy(f.email) },
    minor: f.minor,
    ...(f.minor ? { guardian: { name: f.gName, address: f.gAddress, phone: tidy(f.gPhone), email: tidy(f.gEmail) } } : {}),
    itemType: f.itemType, itemDescription: f.itemDescription, orderRef: f.orderRef,
    amount: f.amount.trim() ? parseAmount(f.amount) : null, currency: f.currency,
    detail: f.detail, request: f.request, replyVia: f.replyVia,
  };
}

export const kindLabel = (k: ComplaintKind, EN = false) => (k === "queja" ? (EN ? "Grievance (queja)" : "Queja") : EN ? "Complaint (reclamo)" : "Reclamo");
export const amountLabel = (item: Complaint["item"]) => (item.amount === null ? "" : `${item.currency === "USD" ? "$" : "S/"}\u00a0${amountText(item.amount)}`);
export const limaDate = (iso: string, EN = false, time = true) =>
  new Date(iso).toLocaleString(EN ? "en-US" : "es-PE", { timeZone: "America/Lima", dateStyle: "long", ...(time ? { timeStyle: "short" as const } : {}) });
