"use client";
// Pedidos y clientes del panel, siempre al día: carga, novedades al instante y cambios hechos aquí mismo.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AUTO_FIXED_EVENT, type AutoFixed } from "@/lib/autoOrders";
import { fetchOrders, fetchUsers, RELOAD_EVENT, STATUS_EVENT, type ApiUser, type StatusChange } from "./api";
import type { Cliente, Order } from "./types";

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

const GAP_MS = 2_000;      // varias novedades seguidas (un chat animado) son una sola recarga
const USERS_MS = 120_000;  // la lista de cuentas cambia poco: no se pide con cada mensaje

/** `onLoad`: cada vez que el servidor trae pedidos distintos (para avisar de lo nuevo). */
export function useOrders(onLoad: (orders: Order[]) => void) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [users, setUsers] = useState<ApiUser[] | null>(null);
  const [usersFailed, setUsersFailed] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [failed, setFailed] = useState(false); // última carga fallida: se conserva lo anterior y se avisa
  const [now, setNow] = useState(() => Date.now()); // hora de referencia de toda la pantalla
  const notify = useRef(onLoad);
  useEffect(() => { notify.current = onLoad; });

  const raw = useRef<string | null>(null); // última respuesta tal cual: si no cambia, nada se vuelve a dibujar
  const asked = useRef(0), applied = useRef(0); // nº de carga pedida y aplicada (una respuesta más vieja se descarta)
  const usersAt = useRef(0);

  const loadUsers = useCallback(async (force: boolean) => {
    if (!force && Date.now() - usersAt.current < USERS_MS) return;
    usersAt.current = Date.now();
    const list = await fetchUsers();
    setUsersFailed(!list);
    if (list) setUsers(list); else usersAt.current = 0;
  }, []);

  // Si el servidor falla se CONSERVA lo último bueno (una lista vacía haría creer que todo está al día, cerraría el chat
  // abierto y luego avisaría «Nuevo pedido» de todos).
  const refresh = useCallback(async (force: boolean) => {
    const my = ++asked.current;
    const r = await fetchOrders(raw.current);
    if (my < applied.current) return;
    applied.current = my;
    setNow(Date.now());
    if (!r) return setFailed(true);
    if (r !== "same") { raw.current = r.raw; setOrders(r.orders); notify.current(r.orders); }
    setLastSync(Date.now());
    setFailed(false);
    void loadUsers(force);
  }, [loadUsers]);

  // Recargar sin amontonar peticiones: si algo cambia mientras se carga, se vuelve a cargar al terminar (así nunca se queda
  // con datos de antes del cambio).
  const running = useRef<Promise<void> | null>(null), again = useRef(false), lastAt = useRef(0);
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reload = useCallback((force = false): Promise<void> => {
    if (running.current) { again.current = true; return running.current; }
    running.current = (async () => {
      try { do { again.current = false; await refresh(force); lastAt.current = Date.now(); } while (again.current); } finally { running.current = null; }
    })();
    return running.current;
  }, [refresh]);
  const reloadSoon = useCallback(() => {
    later.current ??= setTimeout(() => { later.current = null; void reload(); }, Math.max(0, lastAt.current + GAP_MS - Date.now()));
  }, [reload]);
  useEffect(() => () => { if (later.current) { clearTimeout(later.current); later.current = null; } }, []);

  // Novedades al instante: el servidor responde en cuanto cambia cualquier pedido (nuevo pedido, estado, mensaje del cliente,
  // reseña…), también si el cambio lo hizo otro administrador u otro dispositivo.
  const eventsOkAt = useRef(0);
  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    (async () => {
      let since = 0, fails = 0;
      while (alive) {
        ctrl = new AbortController();
        let data: { success?: boolean; changed?: boolean; at?: number } | null = null;
        try {
          const res = await fetch(`/api/admin-orders/events${since ? `?since=${since}&wait=1` : ""}`, { cache: "no-store", signal: ctrl.signal });
          if (res.ok) data = await res.json().catch(() => null);
        } catch { /* sin conexión o cortado a propósito */ }
        if (!alive) return;
        if (data?.success && typeof data.at === "number") {
          fails = 0;
          eventsOkAt.current = Date.now();
          if (since && data.changed) reloadSoon();
          since = data.at;
        } else {
          fails += 1;
          eventsOkAt.current = 0;
          await new Promise((r) => setTimeout(r, Math.min(30_000, 2000 * fails)));
        }
      }
    })();
    // Al volver a la pestaña o recuperar la conexión: recarga y retoma la espera de inmediato.
    const wake = () => { if (document.visibilityState === "visible") { ctrl?.abort(); void reload(); } };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      alive = false; ctrl?.abort();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [reload, reloadSoon]);

  // Primera carga y, por si los avisos al instante fallan, refresco cada 10 s (cada 30 s si funcionan).
  useEffect(() => {
    void reload();
    const iv = setInterval(() => {
      const live = Date.now() - eventsOkAt.current < 45_000;
      if (live && Date.now() - lastAt.current < 30_000) return;
      void reload();
    }, 10_000);
    return () => clearInterval(iv);
  }, [reload]);

  // Lo que se cambia desde este panel se ve al instante (sin esperar a la recarga, que va detrás).
  useEffect(() => {
    const patch = (dbId: string, change: (o: Order) => Order) => {
      // Una recarga que ya estaba en camino traería el estado anterior: se descarta.
      applied.current = asked.current + 1;
      raw.current = null;
      setOrders((os) => os.map((o) => (o.dbId === dbId ? change(o) : o)));
      void reload();
    };
    const onStatus = (e: Event) => {
      const d = (e as CustomEvent<StatusChange>).detail;
      if (!d?.dbId) return;
      const at = new Date().toISOString();
      patch(d.dbId, (o) => ({
        ...o, status: d.ui, updatedAt: at,
        ...(d.ui !== o.status ? { chatState: null, chatProblem: false } : {}),
        ...(d.ui === "entregado" ? { deliveredAt: at } : {}),
        ...(["rechazado", "cancelado", "reembolsado"].includes(d.ui) ? { statusNote: d.note || undefined } : {}),
        ...(d.ui === "reembolsado" ? { refundAmount: d.amount ?? o.total, refundedAt: at } : {}),
      }));
    };
    // Lo mismo con un ID recién corregido: si se confirma enseguida, la pregunta ya muestra el bueno.
    const onFixed = (e: Event) => {
      const d = (e as CustomEvent<AutoFixed>).detail;
      if (d?.dbId) patch(d.dbId, (o) => ({ ...o, autoTargets: o.autoTargets.map((t) => (d.items.includes(t.item) ? { ...t, uid: d.uid, server: d.server, raw: d.uid, noServer: t.noServer && !d.server } : t)) }));
    };
    const onReload = () => void reload();
    window.addEventListener(STATUS_EVENT, onStatus);
    window.addEventListener(AUTO_FIXED_EVENT, onFixed);
    window.addEventListener(RELOAD_EVENT, onReload);
    return () => { window.removeEventListener(STATUS_EVENT, onStatus); window.removeEventListener(AUTO_FIXED_EVENT, onFixed); window.removeEventListener(RELOAD_EVENT, onReload); };
  }, [reload]);

  // Los «hace 5 min» avanzan aunque no llegue nada nuevo.
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(iv); }, []);

  const clientes = useMemo(() => buildClientes(users ?? [], orders), [users, orders]);
  return { orders, clientes, usersReady: !!users, usersFailed, now, lastSync, failed, reload };
}
