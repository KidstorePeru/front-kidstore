"use client";
// Página "Mi pedido": estado del pedido en vivo y su chat. Aquí se carga el pedido y se decide qué se ve (cargando, no
// encontrado, sin conexión o el pedido).
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCw, WifiOff } from "lucide-react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { usePreferences } from "@/context/PreferencesContext";
import { api } from "@/lib/api";
import FindOrder from "./FindOrder";
import OrderView, { type TrackedOrder } from "./OrderView";
import { useOrderChat } from "./chat/useOrderChat";

const POLL_MS = 15_000;
const FINAL = ["delivered", "cancelled", "refunded"];

/** Cada pedido empieza de cero (abrir otro enlace no mezcla sus mensajes con los del anterior). */
export default function OrderTrackClient() {
  const token = useSearchParams().get("c") ?? "";
  return <OrderPage key={token} token={token} />;
}

function OrderPage({ token }: { token: string }) {
  const params = useSearchParams();
  // Se lee una sola vez: al limpiar la URL (replaceState) Next actualiza los params y el aviso
  // desaparecería al instante.
  const [isNew] = useState(() => params.get("nuevo") === "1");
  const { lang } = usePreferences();
  const EN = lang === "EN";

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "notfound" | "error">(token ? "loading" : "notfound");
  const [full, setFull] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const { data, status } = await api<{ order: TrackedOrder }>(`/orders/track/${encodeURIComponent(token)}`);
    if (data?.order) { setOrder(data.order); setState("ok"); }
    else if (status === 404) setState("notfound");
    else setState((s) => (s === "ok" ? s : "error")); // sin conexión: se mantiene lo último que se vio
  }, [token]);

  const chat = useOrderChat(token, state === "ok" && !!order?.hasProof);
  const hasChat = !!order?.hasProof && !chat.gone;

  // Con chat, el estado llega solo por ahí: aquí basta con cargarlo una vez. Sin chat se consulta cada 15 s mientras la
  // pestaña está a la vista (y el pedido no ha terminado); si no cargó, se reintenta igual.
  const poll = state === "error" || (state === "ok" && !hasChat && !FINAL.includes(order?.status ?? ""));
  useEffect(() => { const first = setTimeout(load, 0); return () => clearTimeout(first); }, [load]);
  useEffect(() => {
    if (!poll) return;
    const now = () => { if (document.visibilityState === "visible") load(); };
    const timer = setInterval(now, POLL_MS);
    document.addEventListener("visibilitychange", now);
    window.addEventListener("online", now);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", now); window.removeEventListener("online", now); };
  }, [poll, load]);

  // Quien llega recién de comprar ve "¡Listo!" una vez; la dirección queda limpia para guardarla.
  useEffect(() => {
    if (isNew) window.history.replaceState(null, "", `/mi-pedido?c=${encodeURIComponent(token)}`);
  }, [isNew, token]);

  // Con el chat a pantalla completa (celular), lo demás no se puede tocar ni leer con el lector de pantalla.
  return (
    <>
      <div className="contents" inert={full}><Navbar /></div>
      <main className="min-h-[75vh] bg-page px-4 py-4 lg:px-6 lg:py-5">
        {state === "loading" && <Skeleton EN={EN} />}
        {state === "notfound" && <div className="py-6 lg:py-12"><FindOrder EN={EN} notFound={!!token} /></div>}
        {state === "error" && <LoadError EN={EN} onRetry={load} />}
        {state === "ok" && order && <OrderView order={order} chat={hasChat ? chat : null} token={token} isNew={isNew} EN={EN} full={full} onFull={setFull} />}
      </main>
      <div className="contents" inert={full}><Footer /></div>
    </>
  );
}

function LoadError({ EN, onRetry }: { EN: boolean; onRetry: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  return (
    <div role="alert" className="mx-auto flex max-w-[460px] flex-col items-center py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-warn-soft text-warn"><WifiOff size={26} aria-hidden /></span>
      <h1 className="mt-4 text-xl font-bold text-ink">{EN ? "We couldn't load your order" : "No pudimos cargar tu pedido"}</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{EN ? "Your order is safe. Check your connection; we'll try again automatically." : "Tu pedido está a salvo. Revisa tu conexión; lo intentaremos de nuevo automáticamente."}</p>
      <button type="button" disabled={busy} onClick={async () => { setBusy(true); await onRetry(); setBusy(false); }} className="btn btn-primary mt-5">
        <RotateCw size={17} aria-hidden className={busy ? "animate-spin" : ""} /> {EN ? "Try again" : "Reintentar"}
      </button>
    </div>
  );
}

function Skeleton({ EN }: { EN: boolean }) {
  const bar = "block rounded bg-line-soft";
  return (
    <div role="status" className="mx-auto grid max-w-[720px] animate-pulse grid-cols-1 gap-3 lg:max-w-[1160px] lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-5">
      <span className="sr-only">{EN ? "Loading your order…" : "Cargando tu pedido…"}</span>
      <div className="space-y-3 lg:order-2 lg:space-y-5">
        <div className="panel space-y-3 p-4 lg:p-5"><span className="flex justify-between"><span className={`${bar} h-6 w-32`} /><span className={`${bar} h-6 w-28 rounded-full`} /></span><span className={`${bar} h-2 w-full`} /><span className={`${bar} h-4 w-1/2`} /></div>
        <div className="panel flex gap-3 p-4 lg:p-5"><span className={`${bar} h-11 w-11 rounded-xl`} /><span className="flex-1 space-y-2"><span className={`${bar} h-4 w-2/3`} /><span className={`${bar} h-4 w-full`} /></span></div>
      </div>
      <div className="panel h-[420px] p-4 lg:order-1 lg:h-[600px]"><span className="flex items-center gap-3"><span className={`${bar} h-10 w-10 rounded-full`} /><span className={`${bar} h-4 w-40`} /></span></div>
    </div>
  );
}
