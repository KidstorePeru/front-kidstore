// Los pedidos del panel, siempre al día sin pedirlos todos cada vez: al abrir, los que siguen en curso y los recientes; con
// cada novedad, solo los que cambiaron; y el resto del historial una vez, por detrás. Si el servidor no entiende esos filtros,
// se cargan todos, como antes. No depende de React ni del navegador: lo prueba tests/pedidos-panel.test.mjs.
import type { History, Order } from "./types";

/** Un pedido tal como llega del servidor (panel/api.ts lo convierte). */
export interface OrderRow { id?: string | number; orderId?: string | number }
/** `total`: cuántos pedidos hay en la base. null = un servidor anterior, que siempre los manda todos. */
export interface OrdersAnswer { rows: OrderRow[]; total: number | null }

export interface OrdersSnapshot {
  orders: Order[]; // del más nuevo al más antiguo
  lastSync: number | null;
  failed: boolean; // la última carga falló: se conserva lo anterior y se avisa
  history: History["state"];
  missing: number;
}

interface Options {
  /** Pide pedidos con esos parámetros («» = todos). null = el servidor falló, que NO es lo mismo que «no hay pedidos». */
  fetchOrders: (query: string) => Promise<OrdersAnswer | null>;
  /** `twin`: en esta misma respuesta hay otro pedido con el mismo número. */
  toOrder: (row: OrderRow, twin: boolean) => Order;
  /** Días de la carga normal. */
  days: () => number;
  onChange: (s: OrdersSnapshot) => void;
  /** El servidor trajo algo distinto (`quiet`: solo es historial antiguo, no una novedad). */
  onNews?: (orders: Order[], quiet: boolean) => void;
}

interface Entry { raw: string; at: number; time: number; order: Order }

const DAY = 86_400_000;
const PAGE = 500;       // lo máximo que da el servidor por página
const IDS = 200;        // …y los que deja pedir de una vez
const AUTO_MAX = 3_000; // con más pedidos antiguos que estos, el historial se trae solo al pedirlo
const GAP = 1_500;      // varias novedades seguidas (un chat animado) son una sola petición
const FRESH = 60_000;   // aunque los avisos al instante funcionen, la lista se repasa una vez por minuto

const idOf = (r: OrderRow) => String(r.id ?? r.orderId);
/** Lo que el servidor manda siempre, por antiguo que sea: si uno así deja de venir, es que cambió. */
const inCourse = (o: Order) => ["verificar", "pendiente", "procesando"].includes(o.status) || o.newProof || (o.status === "entregado" && o.chatState === "open" && !o.receivedAt);

export function createOrderSync({ fetchOrders, toOrder, days, onChange, onNews }: Options) {
  const map = new Map<string, Entry>();
  const wanted = new Set<string>();   // pedidos por refrescar
  let sorted: Order[] | null = [];
  let seq = 0;                        // n.º de cada petición y de cada cambio hecho aquí: una respuesta más vieja no pisa nada
  let total: number | null = null, all = false, whole = false; // whole: el servidor no entiende los filtros
  let recent = false, refill = false; // falta pedir la carga normal / volver a traer el historial
  let failed = false, lastSync: number | null = null, lastRecent = 0, lastAt = 0;
  let history: History["state"] = "part", tries = 0;
  let running: Promise<void> | null = null, filling: Promise<boolean> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let alive = true;

  const list = () => (sorted ??= [...map.values()].sort((a, b) => b.time - a.time || Number(b.order.dbId) - Number(a.order.dbId)).map((e) => e.order));
  const missing = () => (all ? 0 : Math.max(0, (total ?? 0) - map.size));
  const publish = () => { if (alive) onChange({ orders: list(), lastSync, failed, history, missing: missing() }); };
  /** Una respuesta buena: si trajo algo distinto, se anuncia. */
  const done = (changed: boolean, quiet = false) => {
    lastSync = Date.now(); failed = false;
    if (changed && alive) onNews?.(list(), quiet);
    publish();
  };
  const fail = () => { failed = true; publish(); return false; };

  /** Suma lo que llegó y devuelve los pedidos que de verdad cambiaron (los demás conservan su objeto: no se redibujan). */
  function merge(rows: OrderRow[], req: number): Order[] {
    const times = new Map<string, number>(), out: Order[] = [];
    for (const r of rows) { const n = String(r.orderId ?? r.id); times.set(n, (times.get(n) ?? 0) + 1); }
    for (const r of rows) {
      const id = idOf(r), old = map.get(id), twin = (times.get(String(r.orderId ?? r.id)) ?? 0) > 1;
      if (old && old.at > req) continue; // se cambió aquí, o llegó algo más nuevo, después de pedir esto
      const raw = JSON.stringify(r) + (twin ? "+" : "");
      if (old && old.raw === raw) { old.at = req; continue; }
      const order = toOrder(r, twin);
      map.set(id, { raw, at: req, time: Date.parse(order.createdAt) || 0, order });
      out.push(order);
    }
    if (out.length) sorted = null;
    return out;
  }
  function drop(ids: Iterable<string>, req: number): boolean {
    let any = false;
    for (const id of ids) { const e = map.get(id); if (e && e.at < req) { map.delete(id); any = true; } }
    if (any) sorted = null;
    return any;
  }
  /** Llegaron todos: lo que ya no está, se borró de verdad. */
  function mergeAll(rows: OrderRow[], req: number): boolean {
    const got = new Set(rows.map(idOf)), changed = merge(rows, req).length > 0;
    const gone = drop([...map.keys()].filter((id) => !got.has(id)), req);
    all = true; history = "all"; refill = false;
    return changed || gone;
  }

  async function loadRecent(): Promise<boolean> {
    recent = false;
    const req = ++seq, d = days(), a = await fetchOrders(whole ? "" : `days=${d}`);
    if (!alive) return false;
    if (!a) { recent = true; return fail(); }
    total = a.total ?? a.rows.length;
    if (a.total === null) whole = true;
    lastRecent = Date.now();
    if (whole || a.rows.length >= total) { done(mergeAll(a.rows, req)); return true; }
    const changed = merge(a.rows, req).length > 0, got = new Set(a.rows.map(idOf));
    const today = Math.max(Date.now(), ...a.rows.map((r) => map.get(idOf(r))?.time ?? 0)); // por si el reloj de este equipo está atrasado
    // Debía venir y no vino (se entregó, se borró…): se pregunta por él, nunca se quita sin saber.
    for (const [id, e] of map) if (!got.has(id) && e.at < req && (e.time > today - (d - 1) * DAY || inCourse(e.order))) wanted.add(id);
    if (map.size < total) all = false;
    if (!all && history === "all") history = "part";
    done(changed);
    if (refill || (!all && !filling && missing() <= AUTO_MAX && tries < 3)) void fill();
    return true;
  }

  async function loadWanted(): Promise<boolean> {
    const batch = [...wanted].slice(0, IDS), req = ++seq;
    for (const id of batch) wanted.delete(id);
    const a = await fetchOrders(`ids=${batch.join(",")}`);
    if (!alive) return false;
    if (!a) { for (const id of batch) wanted.add(id); return fail(); }
    total = a.total ?? total;
    const asked = new Set(batch), got = new Set(a.rows.map(idOf));
    if (a.rows.some((r) => !asked.has(idOf(r)))) { // mandó también otros: no entiende el filtro
      whole = true; lastRecent = Date.now();
      done(mergeAll(a.rows, req));
      return true;
    }
    const changed = merge(a.rows, req), gone = drop(batch.filter((id) => !got.has(id)), req);
    // El otro pedido con esa misma captura o ese mismo número también tiene ahora su aviso.
    for (const o of changed) {
      for (const p of o.proofSeenIn) { const x = map.get(p.id); if (x && !x.order.proofSeenIn.some((y) => y.id === o.dbId)) wanted.add(p.id); }
      if (o.sameNumber) for (const [id, x] of map) if (x.order.id === o.id && !x.order.sameNumber) wanted.add(id);
    }
    done(changed.length > 0 || gone);
    return true;
  }

  /** De una en una; si algo cambia mientras se carga, se vuelve a pedir al terminar. */
  function pump(): Promise<void> {
    if (!recent && !wanted.size) return running ?? Promise.resolve();
    running ??= (async () => {
      try { while (alive && (recent || wanted.size) && (await (recent ? loadRecent() : loadWanted()))); } finally { running = null; lastAt = Date.now(); }
    })();
    return running;
  }
  const soon = () => { timer ??= setTimeout(() => { timer = null; void pump(); }, Math.max(0, lastAt + GAP - Date.now())); };

  /** Trae los pedidos antiguos, por páginas. */
  function fill(): Promise<boolean> {
    filling ??= (async () => {
      const again = all; // ya estaba todo: se repasa sin que se note
      refill = false;
      if (!again) { history = "loading"; publish(); }
      const oldest = Date.now() - days() * DAY;
      let before = 0;
      for (const [id, e] of map) if (e.time >= oldest && (!before || Number(id) < before)) before = Number(id);
      let changed = false, ok = true;
      for (;;) {
        const req = ++seq, a = await fetchOrders(`${before ? `before=${before}&` : ""}limit=${PAGE}`);
        if (!alive) return false;
        if (!a) { ok = false; break; }
        total = a.total ?? a.rows.length;
        changed = merge(a.rows, req).length > 0 || changed;
        const low = a.rows.reduce((m, r) => Math.min(m, Number(r.id)), Infinity);
        if (a.rows.length < PAGE || !(low < (before || Infinity))) break;
        before = low;
      }
      // Las páginas van por número interno: si por lo que sea no salió la cuenta, se piden todos una vez.
      if (ok && map.size < (total ?? 0)) {
        const req = ++seq, a = await fetchOrders("");
        if (!alive) return false;
        if (a) { total = a.total ?? a.rows.length; changed = mergeAll(a.rows, req) || changed; } else ok = false;
      }
      all = ok || again; history = all ? "all" : "error"; refill = !ok && again; tries = ok ? 0 : tries + 1;
      if (ok || changed) done(changed, true); else publish();
      return ok;
    })().finally(() => { filling = null; });
    return filling;
  }

  return {
    /** Repasa los pedidos en curso y los recientes. `everything`: y también el historial. */
    reload(everything = false): Promise<void> { recent = true; if (everything) refill = all || refill; return pump(); },
    /** Cambiaron estos pedidos; sin lista, no se sabe cuáles y se repasa todo. */
    changed(ids?: string[]) {
      if (ids && !whole) for (const id of ids) wanted.add(id); else { recent = true; refill = !whole && (all || refill); }
      soon();
    },
    /** Trae estos pedidos ya mismo (abrir el chat de uno que todavía no está en la lista). */
    want(id: string) { if (!map.has(id) && !whole) { wanted.add(id); void pump(); } },
    /** Un cambio hecho aquí: se ve al instante y luego se confirma con el servidor. */
    patch(id: string, change: (o: Order) => Order) {
      const e = map.get(id);
      if (e) { map.set(id, { ...e, raw: "", at: ++seq, order: change(e.order) }); sorted = null; publish(); }
      if (whole) recent = true; else wanted.add(id);
      void pump();
    },
    /** Cada pocos segundos. `live`: los avisos al instante están funcionando. */
    tick(live: boolean) {
      if (!live || Date.now() - lastRecent >= (whole ? FRESH / 2 : FRESH)) recent = true;
      if (recent || wanted.size) void pump();
    },
    loadAll: () => (all ? Promise.resolve(true) : fill()),
    async search(text: string): Promise<boolean> {
      const req = ++seq, a = await fetchOrders(`q=${encodeURIComponent(text)}&limit=${PAGE}`);
      if (!alive || !a) return false;
      total = a.total ?? total;
      done(merge(a.rows, req).length > 0, true);
      return true;
    },
    stop() { alive = false; if (timer) clearTimeout(timer); },
  };
}
export type OrderSync = ReturnType<typeof createOrderSync>;
