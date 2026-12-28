"use client";
// Lo que está a medias en cada chat: el texto sin enviar (queda en esta pestaña del navegador), las imágenes listas y los
// mensajes que se están enviando o que fallaron. Vive fuera del chat: al cambiar de pedido no se pierde ni va a otro cliente.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { plainChat } from "@/lib/chatFormat";
import { type ChatMessage, newClientId } from "@/lib/orderChat";
import { prepareProof } from "@/lib/paymentProof";
import { lostSession } from "../panel/api";
import { call, PHOTOS_MS } from "./net";

export const MAX_SHOTS = 6;
export interface Shot { id: number; data: string; preview: string }
let shotSeq = 0;

/** Imágenes de un portapapeles o de lo que se arrastró. */
export const imageFiles = (dt: DataTransfer | null) => [...(dt?.files ?? [])].filter((f) => f.type.startsWith("image/"));

/** Lee las imágenes (las reduce a JPEG). `room` = cuántas caben todavía. */
export async function readShots(files: File[], room: number): Promise<{ shots: Shot[]; error: string }> {
  const imgs = files.filter((f) => f.type.startsWith("image/"));
  let error = imgs.length < files.length ? "Solo se pueden adjuntar imágenes." : "";
  if (imgs.length > room) error = room <= 0 ? `Máximo ${MAX_SHOTS} imágenes.` : `Solo ${room === 1 ? "entró la primera" : `entraron las primeras ${room}`}: el máximo es ${MAX_SHOTS}.`;
  const shots: Shot[] = [];
  for (const f of imgs.slice(0, Math.max(0, room))) {
    try {
      const p = await prepareProof(f);
      shots.push({ id: ++shotSeq, data: p.data, preview: p.preview });
    } catch (e) {
      error = e instanceof Error && e.message === "too-big" ? "Una imagen es demasiado grande." : e instanceof Error && e.message === "blank" ? "Una de las imágenes salió en blanco o cortada: haz otra captura." : "No se pudo leer una de las imágenes.";
    }
  }
  return { shots, error };
}

/** Lo que se envía: texto, imagen, código del Club o link de activación (el servidor arma esos dos mensajes). */
export interface Outgoing { text?: string; image?: Shot; clubCode?: string; activationLink?: string;
  /** Ese código ya se había enviado antes: mandarlo igual. */
  reuse?: boolean }
/** `unsure`: no hubo respuesta, puede que sí haya entrado. `delivered`: con ese código el pedido pasó a Entregado. `left`: códigos que faltan si lleva varios Clubs. */
export interface Sent { id?: number; delivered?: boolean; left?: number; error?: string; code?: string; lost?: boolean; unsure?: boolean }
/** sent: el servidor ya lo tiene; se ve hasta que llega el mensaje definitivo (`id`). */
export interface OutMessage extends Outgoing { clientId: string; at: string; state: "sending" | "failed" | "sent"; id?: number; error?: string }

interface Entry { text: string; shots: Shot[]; out: OutMessage[] }
const EMPTY: Entry = { text: "", shots: [], out: [] };
const KEY = "kidstore_admin_draft:";
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let version = 0;

const readSaved = (id: string) => { try { return sessionStorage.getItem(KEY + id) ?? ""; } catch { return ""; } };
function get(id: string): Entry {
  let e = entries.get(id);
  if (!e) {
    if (typeof window === "undefined") return EMPTY;
    const text = readSaved(id);
    e = text ? { ...EMPTY, text } : EMPTY;
    entries.set(id, e);
  }
  return e;
}
function set(id: string, change: Partial<Entry>) {
  const next = { ...get(id), ...change };
  entries.set(id, next);
  if (change.text !== undefined) {
    try { if (next.text) sessionStorage.setItem(KEY + id, next.text); else sessionStorage.removeItem(KEY + id); } catch { /* sin almacenamiento: vive mientras no se recargue */ }
  }
  version += 1;
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Borra todos los borradores (al cerrar sesión: otra persona puede usar esta computadora). */
export function clearDrafts() {
  entries.clear();
  try { for (const k of Object.keys(sessionStorage)) if (k.startsWith(KEY)) sessionStorage.removeItem(k); } catch { /* nada guardado */ }
  version += 1;
  listeners.forEach((l) => l());
}

const OWNER = "kidstore_admin_draft_owner";
const session = () => { try { return localStorage.getItem("kidstore_admin_session"); } catch { return null; } };
/** Mientras se usan los chats: los borradores son de quien entró. Se borran si cerró sesión o si entra otra persona. */
export function guardDrafts() {
  let me = "";
  try {
    me = String(JSON.parse(session() || "{}")?.email ?? "");
    if ((sessionStorage.getItem(OWNER) ?? me) !== me) clearDrafts();
    sessionStorage.setItem(OWNER, me);
  } catch { /* sin almacenamiento: no hay nada guardado */ }
  return () => { if (me && !session()) clearDrafts(); };
}

/** Lo que hay sin enviar en un chat (para la lista): su texto, «1 imagen» o un envío que falló. */
export function useDrafts() {
  const v = useSyncExternalStore(subscribe, () => version, () => 0);
  return useMemo(() => ({
    v,
    of(id: string): { text: string; failed: boolean } | null {
      const e = get(id), failed = e.out.some((m) => m.state === "failed");
      if (failed) return { text: "No se envió un mensaje", failed };
      const text = (e.text.startsWith("/") ? "" : plainChat(e.text.trim())) || (e.shots.length ? (e.shots.length === 1 ? "1 imagen" : `${e.shots.length} imágenes`) : "");
      return text ? { text, failed } : null;
    },
  }), [v]);
}

/** El servidor avisa: ese código del Club ya se envió antes (en este pedido o en otro). */
export const CODE_USED = "CLUB_CODE_USED";
const chains = new Map<string, Promise<void>>(); // los mensajes de un chat salen de uno en uno y en orden

/** Envía un mensaje. `clientId` lo identifica: si se corta la señal y se reintenta, el servidor no lo guarda dos veces. */
export async function postMessage(orderId: string, clientId: string, m: Outgoing): Promise<Sent> {
  const { text, image, clubCode, activationLink, reuse } = m;
  const { ok, status, json, late } = await call(`/api/admin-orders/${orderId}/messages`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, ...(clubCode ? { clubCode, reuse } : activationLink ? { activationLink } : image ? { image: { data: image.data } } : { text, fmt: true }) }), // fmt: lleva *negrita* y _cursiva_
  }, image ? PHOTOS_MS : undefined);
  if (late) return { error: "No hubo respuesta: no sabemos si llegó. Reintenta, no se repetirá.", unsure: true };
  if (!status) return { error: "Sin conexión: no se envió.", unsure: true };
  if (status === 401) return { error: "Tu sesión se cerró: vuelve a entrar al panel.", lost: true };
  if (!ok || !json.success) return { error: typeof json.error === "string" ? json.error : `No se envió (error ${status}).`, code: typeof json.code === "string" ? json.code : undefined };
  return { id: Number(json.id) || undefined, delivered: json.delivered === true, left: Number(json.left) || undefined };
}

async function deliver(id: string, clientId: string, onSent: (m: Outgoing, r: Sent) => void) {
  const m = get(id).out.find((x) => x.clientId === clientId);
  if (!m || m.state !== "sending") return;
  const r = await postMessage(id, clientId, m);
  if (r.lost) {
    // Se va a la entrada del panel: lo que escribió vuelve a la caja, que sí se conserva.
    const text = m.text ?? m.clubCode ?? m.activationLink;
    if (text) set(id, { text: [text, get(id).text].filter(Boolean).join("\n"), out: get(id).out.filter((x) => x.clientId !== clientId) });
    lostSession();
    return;
  }
  const change = r.error !== undefined ? { state: "failed" as const, error: r.code === CODE_USED ? `${r.error} Para mandarlo igual, usa «Enviar un código del Club».` : r.error } : { state: "sent" as const, id: r.id, error: undefined };
  set(id, { out: get(id).out.map((x) => (x.clientId === clientId ? { ...x, ...change } : x)) });
  if (r.error === undefined) onSent(m, r);
}

/** Llegaron mensajes definitivos: se quitan los que estaban en camino. */
export function settle(id: string, messages: ChatMessage[]) {
  const { out } = get(id);
  if (!out.length) return;
  const left = out.filter((m) => !messages.some((x) => x.clientId === m.clientId || (m.id != null && x.id >= m.id && x.from === "admin")));
  if (left.length !== out.length) set(id, { out: left });
}

/** El borrador de un chat y sus envíos. `onSent`: el servidor lo recibió (el chat pide el mensaje definitivo). */
export function useDraft(id: string, onSent: (m: Outgoing, r: Sent) => void) {
  const e = useSyncExternalStore(subscribe, () => get(id), () => EMPTY);
  const queue = useCallback((clientId: string) => {
    const next = (chains.get(id) ?? Promise.resolve()).then(() => deliver(id, clientId, onSent));
    chains.set(id, next);
  }, [id, onSent]);

  return {
    text: e.text, shots: e.shots, out: e.out,
    setText: (text: string) => set(id, { text }),
    setShots: (change: (prev: Shot[]) => Shot[]) => set(id, { shots: change(get(id).shots) }),
    /** Pone en camino varios mensajes (cada uno con su identificador: reintentar no lo repite). */
    send(list: Outgoing[]) {
      const out = list.map((m): OutMessage => ({ ...m, clientId: newClientId(), at: new Date().toISOString(), state: "sending" }));
      set(id, { out: [...get(id).out, ...out] });
      out.forEach((m) => queue(m.clientId));
    },
    /** Reintenta lo que falló desde ese mensaje, en orden. */
    retry(clientId: string) {
      set(id, { out: get(id).out.map((m) => (m.clientId === clientId ? { ...m, state: "sending" as const, error: undefined } : m)) });
      queue(clientId);
    },
    /** Quita un mensaje que no salió: el texto vuelve a la caja (si está vacía) para corregirlo. */
    discard(clientId: string) {
      const m = get(id).out.find((x) => x.clientId === clientId), text = m?.text ?? m?.clubCode ?? m?.activationLink;
      set(id, { out: get(id).out.filter((x) => x.clientId !== clientId), ...(text && !get(id).text ? { text } : {}) });
    },
  };
}
export type Draft = ReturnType<typeof useDraft>;
