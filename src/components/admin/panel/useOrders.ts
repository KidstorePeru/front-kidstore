"use client";
// Pedidos y clientes del panel, siempre al día: carga (panel/orderSync.ts), novedades al instante y cambios hechos aquí mismo.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AUTO_FIXED_EVENT, type AutoFixed } from "@/lib/autoOrders";
import { isTiktok } from "../chat/tiktok";
import { adminFetch, fetchOrders, fetchUsers, RELOAD_EVENT, STATUS_EVENT, toOrder, type ApiUser, type StatusChange } from "./api";
import { createOrderSync, type OrdersSnapshot, type OrderSync } from "./orderSync";
import { periodDays } from "./sales";
import type { Cliente, History, Order } from "./types";

/** Clientes = registrados + quienes compraron como invitados. */
function buildClientes(registered: ApiUser[], orders: Order[]): Cliente[] {
  const map = new Map<string, Cliente>();
  for (const u of registered) {
    const email = (u.email || "").toLowerCase();
    if (email) map.set(email, { email, name: u.fullName || u.username || email.split("@")[0], phone: u.phone || undefined, createdAt: u.createdAt, registered: true });
  }
  for (const o of orders) {
    if (!o.email) continue;
    const ex = map.get(o.email);
    if (!ex) map.set(o.email, { email: o.email, name: o.customerName, phone: o.phone, createdAt: o.createdAt, registered: false });
    else {
      if (!ex.phone && o.phone) ex.phone = o.phone;
      // Invitado: su fecha es la del PRIMER pedido (los pedidos llegan del más nuevo al más antiguo).
      if (!ex.registered && Date.parse(o.createdAt) < Date.parse(ex.createdAt)) ex.createdAt = o.createdAt;
    }
  }
  return Array.from(map.values());
}

const USERS_MS = 120_000; // la lista de cuentas cambia poco: no se pide con cada mensaje
/** Días de la carga normal: dos meses, y siempre el mes pasado entero (para que sus ventas salgan completas). */
const windowDays = () => Math.max(60, Math.ceil((Date.now() - Date.parse(`${periodDays("anterior", Date.now()).from}T05:00:00Z`)) / 86_400_000));
const EMPTY: OrdersSnapshot = { orders: [], lastSync: null, failed: false, history: "part", missing: 0 };

/** `onNews`: el servidor trajo pedidos distintos, para avisar de lo nuevo (`quiet`: solo es historial antiguo). */
export function useOrders(onNews: (orders: Order[], quiet: boolean) => void) {
  const [snap, setSnap] = useState(EMPTY);
  const [users, setUsers] = useState<ApiUser[] | null>(null);
  const [usersFailed, setUsersFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now()); // hora de referencia de toda la pantalla
  const notify = useRef(onNews);
  useEffect(() => { notify.current = onNews; });
  const sync = useRef<OrderSync | null>(null);

  const usersAt = useRef(0);
  const loadUsers = useCallback(async (force: boolean) => {
    if (!force && Date.now() - usersAt.current < USERS_MS) return;
    usersAt.current = Date.now();
    const list = await fetchUsers();
    setUsersFailed(!list);
    if (list) setUsers(list); else usersAt.current = 0;
  }, []);

  useEffect(() => {
    let alive = true;
    const s = sync.current = createOrderSync({
      fetchOrders, toOrder, days: windowDays,
      onChange: (next) => { setSnap(next); setNow(Date.now()); if (next.lastSync && !next.failed) void loadUsers(false); },
      onNews: (orders, quiet) => notify.current(orders, quiet),
    });
    void s.reload();

    // Novedades al instante: el servidor responde en cuanto cambia cualquier pedido (nuevo pedido, estado, mensaje del cliente,
    // reseña…) y dice cuáles, también si el cambio lo hizo otro administrador u otro dispositivo.
    let okAt = 0, ctrl: AbortController | null = null, awake = false;
    (async () => {
      let since = 0, fails = 0, opening = true;
      while (alive) {
        ctrl = new AbortController(); awake = false;
        let data: { success?: boolean; changed?: boolean; at?: number; ids?: string[] } | null = null;
        try {
          const res = await adminFetch(`/api/admin-orders/events${since ? `?since=${since}&wait=1` : ""}`, { signal: ctrl.signal });
          if (res.ok) data = await res.json().catch(() => null);
        } catch { /* sin conexión o cortado a propósito */ }
        if (!alive) return;
        if (data?.success && typeof data.at === "number") {
          fails = 0;
          okAt = Date.now();
          if (!since) { since = data.at - 5_000; continue; } // 5 s atrás: por si algo cambió mientras llegaba la primera carga
          if (data.changed) { if (Array.isArray(data.ids)) s.changed(data.ids.map(String)); else if (opening) void s.reload(); else s.changed(); }
          since = data.at; opening = false;
        } else if (!awake) {
          fails += 1;
          okAt = 0;
          await new Promise((r) => setTimeout(r, Math.min(30_000, 2000 * fails)));
        }
      }
    })();

    // Por si los avisos al instante fallan, repaso cada 10 s (una vez por minuto si funcionan).
    const tick = setInterval(() => s.tick(Date.now() - okAt < 45_000), 10_000);
    // Al volver a la ventana o recuperar la conexión: se retoma la espera de inmediato (si la sesión ya no vale, el servidor
    // lo dice ahí mismo) y se repasa lo que esté viejo. Volver dispara dos avisos seguidos: basta con el primero.
    let wokeAt = 0;
    const wake = () => {
      if (document.visibilityState !== "visible" || Date.now() - wokeAt < 1_000) return;
      wokeAt = Date.now(); awake = true; ctrl?.abort(); s.tick(okAt > 0);
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);

    // Lo que se cambia desde este panel se ve al instante (sin esperar al servidor, que va detrás).
    const onStatus = (e: Event) => {
      const d = (e as CustomEvent<StatusChange>).detail;
      if (!d?.dbId) return;
      const at = new Date().toISOString();
      s.patch(d.dbId, (o) => ({
        ...o, status: d.ui, updatedAt: at, newProof: false,
        ...(d.ui !== o.status ? { tiktokStep: d.ui === "procesando" && isTiktok(o) ? "start" as const : null, tiktokInside: undefined } : {}),
        ...(d.ui !== o.status ? { chatState: null, chatProblem: false } : {}),
        ...(d.ui === "entregado" ? { deliveredAt: at } : {}),
        ...(["rechazado", "cancelado", "reembolsado"].includes(d.ui) ? { statusNote: d.note || undefined } : {}),
        ...(d.ui === "reembolsado" ? { refundAmount: d.amount ?? o.total, refundedAt: at,
          refunds: o.refundedAt ? [...(o.refunds ?? [{ amount: o.refundAmount ?? 0, currency: o.currency, at: o.refundedAt }]), { amount: d.amount ?? o.total, currency: o.currency, at }] : undefined } : {}),
      }));
    };
    // Lo mismo con un ID recién corregido: si se confirma enseguida, la pregunta ya muestra el bueno.
    const onFixed = (e: Event) => {
      const d = (e as CustomEvent<AutoFixed>).detail;
      if (d?.dbId) s.patch(d.dbId, (o) => ({ ...o, autoTargets: o.autoTargets.map((t) => (d.items.includes(t.item) ? { ...t, uid: d.uid, server: d.server, raw: d.uid, noServer: t.noServer && !d.server } : t)) }));
    };
    const onReload = (e: Event) => { const id = (e as CustomEvent<unknown>).detail; if (typeof id === "string") s.changed([id]); else void s.reload(); };
    window.addEventListener(STATUS_EVENT, onStatus);
    window.addEventListener(AUTO_FIXED_EVENT, onFixed);
    window.addEventListener(RELOAD_EVENT, onReload);
    return () => {
      alive = false; ctrl?.abort(); s.stop(); clearInterval(tick);
      if (sync.current === s) sync.current = null;
      document.removeEventListener("visibilitychange", wake); window.removeEventListener("focus", wake); window.removeEventListener("online", wake);
      window.removeEventListener(STATUS_EVENT, onStatus); window.removeEventListener(AUTO_FIXED_EVENT, onFixed); window.removeEventListener(RELOAD_EVENT, onReload);
    };
  }, [loadUsers]);

  // Los «hace 5 min» avanzan aunque no llegue nada nuevo.
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(iv); }, []);

  /** Repasa los pedidos. `everything` (botón «Actualizar»): también las cuentas y el historial antiguo. */
  const reload = useCallback(async (everything = false) => { if (everything) void loadUsers(true); await sync.current?.reload(everything); }, [loadUsers]);
  const want = useCallback((dbId: string) => sync.current?.want(dbId), []);
  const loadAll = useCallback(async () => (await sync.current?.loadAll()) ?? false, []);
  const search = useCallback(async (text: string) => (await sync.current?.search(text)) ?? false, []);
  const history = useMemo<History>(() => ({ state: snap.history, missing: snap.missing, loadAll, search }), [snap.history, snap.missing, loadAll, search]);

  const { orders, lastSync, failed } = snap;
  const clientes = useMemo(() => buildClientes(users ?? [], orders), [users, orders]);
  return { orders, clientes, usersReady: !!users, usersFailed, now, lastSync, failed, reload, want, history };
}
