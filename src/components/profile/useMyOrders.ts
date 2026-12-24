"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import type { PastItem } from "@/components/purchase/again";
import { api, getToken } from "@/lib/api";
import { setUnreadMessages } from "@/lib/unread";

export interface MyOrder {
  orderId:       number;
  total:         number;
  currency:      string;
  paymentMethod: string;
  status:        string;
  createdAt:     string;
  updatedAt?:    string;
  items: PastItem[];
  /** Hecho sin iniciar sesión, con este correo. */
  guest?:        boolean;
  /** Código de la página del pedido (/mi-pedido?c=…); con comprobante, ahí está el chat. */
  trackToken?:   string | null;
  hasChat?:      boolean;
  /** Mensajes del equipo que el cliente aún no abrió. */
  unread?:       number;
}

/** Los pedidos de la cuenta. Se vuelven a pedir cada minuto y al volver a la pestaña, para ver los mensajes nuevos. */
export function useMyOrders() {
  const { user, expireSession } = useAuth();
  const email = user?.email;
  const [data, setData] = useState<{ email: string; orders: MyOrder[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const last = useRef(0);

  const load = useCallback(async () => {
    if (!email) return;
    last.current = Date.now();
    const ask = () => api<{ orders: MyOrder[] }>("/orders/me");
    const token = getToken();
    let { data: res, status } = await ask();
    // La sesión cambió mientras se esperaba (contraseña nueva, otra cuenta): esa respuesta ya no cuenta.
    if (getToken() !== token) {
      if (!getToken()) return;
      ({ data: res, status } = await ask());
    }
    if (status === 401) { expireSession(); return; }
    setFailed(!res);
    if (!res) return;
    const orders = res.orders ?? [];
    setData({ email, orders });
    setUnreadMessages(orders.reduce((n, o) => n + (o.unread ?? 0), 0)); // el punto de la cabecera
  }, [email, expireSession]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    const again = () => { if (document.visibilityState === "visible" && Date.now() - last.current > 20_000) void load(); };
    const timer = window.setInterval(again, 60_000);
    document.addEventListener("visibilitychange", again);
    return () => { window.clearTimeout(first); window.clearInterval(timer); document.removeEventListener("visibilitychange", again); };
  }, [load]);

  const refresh = useCallback(async () => { setBusy(true); await load(); setBusy(false); }, [load]);
  // Al cambiar de cuenta o de correo no se enseñan los de antes.
  const orders = data && data.email === email ? data.orders : null;
  return { orders, failed, busy, refresh, unread: (orders ?? []).reduce((n, o) => n + (o.unread ?? 0), 0) };
}
