"use client";
// Página "Mi pedido": estado del pedido en vivo y su chat. Aquí se carga el pedido y se decide qué se ve (cargando, no
// encontrado, sin conexión o el pedido).
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RotateCw, WifiOff } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";
import { api } from "@/lib/api";
import { syncClock } from "@/lib/clock";
import FindOrder from "./FindOrder";
import { useFullChatState } from "./OrderShell";
import OrderSkeleton from "./OrderSkeleton";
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
  // Estrellas que tocó en el correo de la entrega: llegan puestas y aquí las confirma.
  const [stars] = useState(() => (/^[1-5]$/.test(params.get("estrellas") ?? "") ? Number(params.get("estrellas")) : 0));
  const { lang } = usePreferences();
  const EN = lang === "EN";

  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "notfound" | "error">(token ? "loading" : "notfound");
  const [full, setFull] = useFullChatState();
  useEffect(() => () => setFull(false), [setFull]); // al salir o al abrir otro pedido no queda la web bloqueada

  const load = useCallback(async () => {
    if (!token) return;
    const { data, status } = await api<{ order: TrackedOrder }>(`/orders/track/${encodeURIComponent(token)}`);
    if (data?.order) { setOrder(data.order); setState("ok"); }
    else if (status === 404) setState("notfound");
    else setState((s) => (s === "ok" ? s : "error")); // sin conexión: se mantiene lo último que se vio
  }, [token]);

  const chat = useOrderChat(token, state === "ok" && !!order?.hasProof, order?.items);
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

  // El equipo corrigió su usuario de TikTok, mandó su acceso y dijo con qué inicia sesión, o ya le entregamos una parte (o el
  // pedido volvió a empezar y eso se borró): «Tu compra» y «Comprar de nuevo» también tienen que decirlo.
  const fixed = chat.messages.findLast((m) => m.kind === "access" || m.auto === "hand_done" || m.clubCode || (m.kind === "status" && (m.status === "tt_user" || m.status === "processing")))?.id ?? 0;
  useEffect(() => { if (!fixed) return; const again = setTimeout(load, 0); return () => clearTimeout(again); }, [fixed, load]);

  useEffect(() => { void syncClock(); }, []);

  // Quien llega recién de comprar ve "¡Listo!" una vez; la dirección queda limpia para guardarla.
  useEffect(() => {
    if (isNew || stars) window.history.replaceState(null, "", `/mi-pedido?c=${encodeURIComponent(token)}`);
  }, [isNew, stars, token]);

  if (state === "loading") return <OrderSkeleton EN={EN} />;
  if (state === "notfound") return <div className="pb-6 pt-3 sm:pt-6 lg:pb-12 lg:pt-5"><FindOrder EN={EN} notFound={!!token} /></div>;
  if (state === "error" || !order) return <LoadError EN={EN} onRetry={load} />;
  return <OrderView order={order} chat={hasChat ? chat : null} token={token} isNew={isNew} fromMail={stars} EN={EN} full={full} onFull={setFull} />;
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
