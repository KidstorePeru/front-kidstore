"use client";
// Pestaña "Chats" del panel: la lista de conversaciones (pedidos con comprobante) y, al abrir una, el chat con la captura
// del pago, el acceso cifrado a la cuenta del cliente y los botones para confirmar el pago, rechazarlo o marcarlo
// entregado. Cada parte está en components/admin/chat/.
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useActive } from "./chat/activity";
import { ChatList, productNames } from "./chat/ChatList";
import { ChatPanel } from "./chat/ChatPanel";
import { nextPending } from "./chat/next";
import { guardDrafts } from "./chat/store";
import { ACTIVE, type ChatOrder, type SetStatus } from "./chat/types";
import { searchKey } from "./quickReplies";

export { ChatPanel };
export { clearDrafts } from "./chat/store";
export { REJECT_REASONS, type ChatOrder, type StatusOpts } from "./chat/types";

/** ¿Hay una ventana abierta encima? (los atajos del teclado no deben cambiar de chat por detrás) */
const modalOpen = () => !!document.querySelector('dialog[open], [aria-modal="true"]');

export function TabChats({ orders, now, focusId, focusSeq = 0, onSetStatus, onSelect, synced = true, syncError = false, onRetry }: {
  orders: ChatOrder[];
  now: number;
  focusId?: string | null;
  /** Cambia en cada "abrir este chat" (aviso, botón): así se abre aunque la pestaña ya esté montada. */
  focusSeq?: number;
  onSetStatus: SetStatus;
  /** Alguien está viendo ese chat (se cierra su aviso en pantalla). */
  onSelect?: (dbId: string) => void;
  /** Ya llegaron los pedidos al menos una vez. */
  synced?: boolean;
  syncError?: boolean;
  onRetry?: () => void;
}) {
  const [filter, setFilter] = useState<"activos" | "todos">("activos");
  const [selected, setSelected] = useState<string | null>(focusId ?? null);
  // Nueva petición de abrir un chat: se selecciona (si es el mismo, no se toca y no se pierde lo escrito).
  const [seenSeq, setSeenSeq] = useState(focusSeq);
  if (focusSeq !== seenSeq) {
    setSeenSeq(focusSeq);
    if (focusId) setSelected(focusId);
  }
  const active = useActive();
  useEffect(() => guardDrafts(), []);

  // Buscador: nombre, n.º de pedido, producto o cualquier dato (Epic ID, UID, correo…). Busca en todos.
  const [query, setQuery] = useState("");
  const q = searchKey(query.trim()).replace(/^#/, "");
  const chats = useMemo(() => orders
    .filter((o) => o.hasProof && (q
      ? searchKey([o.customerName, o.id, o.email ?? "", o.phone ?? "", ...productNames(o), ...o.items.flatMap((i) => [i.name, ...Object.values(i.details ?? {}).map(String)]), ...Object.values(o.formData || {}).map(String)].join(" ")).includes(q)
      : filter === "todos" || ACTIVE.includes(o.status) || o.chatUnread > 0 || o.dbId === selected
        || ((o.status === "entregado" || o.status === "reembolsado") && o.chatState === "open")))
    .sort((a, b) =>
      (b.chatProblem ? 1 : 0) - (a.chatProblem ? 1 : 0) ||
      (b.chatUnread > 0 ? 1 : 0) - (a.chatUnread > 0 ? 1 : 0) ||
      new Date(b.chatLastAt ?? b.createdAt).getTime() - new Date(a.chatLastAt ?? a.createdAt).getTime()),
  [orders, filter, selected, q]);
  const current = orders.find((o) => o.dbId === selected) ?? null;
  const next = useMemo(() => nextPending(orders, now, selected), [orders, now, selected]);

  const open = useCallback((dbId: string) => { setSelected(dbId); onSelect?.(dbId); }, [onSelect]);

  // Alt+↓ / Alt+↑: siguiente o anterior chat de la lista. Alt+N: el que lleva más tiempo esperando.
  const onAlt = useEffectEvent((e: KeyboardEvent) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || modalOpen()) return;
    if (e.code === "KeyN") { e.preventDefault(); if (next) open(next.order.dbId); return; }
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || !chats.length) return;
    e.preventDefault();
    const at = chats.findIndex((c) => c.dbId === selected);
    open(chats[at < 0 ? 0 : Math.max(0, Math.min(chats.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))].dbId);
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onAlt(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 gap-4">
      <ChatList chats={chats} selected={selected} reading={active ? selected : null} now={now} filter={filter} onFilter={setFilter} query={query} onQuery={setQuery}
        next={next} onOpen={open} loading={!synced && !syncError} error={syncError} onRetry={onRetry}
        className={`${current ? "hidden lg:flex" : "flex"} w-full lg:w-[290px] lg:flex-shrink-0 2xl:w-[340px]`} />
      <div className={`${current ? "flex" : "hidden lg:flex"} min-h-0 min-w-0 flex-1`}>
        {current ? (
          <ChatPanel key={current.dbId} order={current} orders={orders} now={now} next={next} onSetStatus={onSetStatus} onBack={() => setSelected(null)} onOpen={open} onRead={onSelect && (() => onSelect(current.dbId))} />
        ) : (
          <div className="panel flex flex-1 flex-col items-center justify-center p-8 text-center">
            <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary"><MessageCircle size={30} aria-hidden /></span>
            <p className="text-base font-bold text-ink">Elige un chat de la lista</p>
            <p className="mt-1 max-w-sm text-sm text-muted">{next ? `El que lleva más tiempo esperando es #${next.order.id}: ${next.why}.` : synced ? "Ahora mismo no hay nadie esperando." : syncError ? "No se pudieron cargar los pedidos." : "Cargando los pedidos…"}</p>
            {next && <button type="button" onClick={() => open(next.order.dbId)} className="btn btn-primary mt-5">Atender el siguiente</button>}
            <p className="mt-6 hidden text-[13px] text-subtle lg:block">Alt+N abre el siguiente pendiente · Alt+↑ y Alt+↓ cambian de chat</p>
          </div>
        )}
      </div>
    </div>
  );
}
