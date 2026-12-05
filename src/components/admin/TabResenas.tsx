"use client";
// Panel → Reseñas: las deja el cliente en "Mi pedido" después de la entrega. Ninguna se publica
// sola: solo las que el cliente aceptó publicar y tú apruebas aparecen en la web.
import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, MessageCircle, RotateCcw, ShieldAlert, Star } from "lucide-react";
import Stars from "@/components/reviews/Stars";

type ReviewStatus = "pending" | "approved" | "hidden";
interface AdminReview {
  id: number; rating: number; comment: string; displayName: string; product: string | null;
  consent: boolean; status: ReviewStatus; createdAt: string; moderatedAt: string | null;
  hasImage: boolean; dbId: string; orderId: string; customerName: string; email: string;
}

const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16 };
const STATUS: Record<ReviewStatus, { label: string; color: string; bg: string }> = {
  pending:  { label: "Por revisar", color: "#F59E0B", bg: "rgba(245,158,11,0.12)" },
  approved: { label: "Publicada",   color: "#22C55E", bg: "rgba(34,197,94,0.12)" },
  hidden:   { label: "Oculta",      color: "rgba(255,255,255,0.5)", bg: "rgba(255,255,255,0.06)" },
};
const FILTERS: { id: "todas" | ReviewStatus; label: string }[] = [
  { id: "pending", label: "Por revisar" }, { id: "approved", label: "Publicadas" }, { id: "hidden", label: "Ocultas" }, { id: "todas", label: "Todas" },
];
const fmt = (iso: string) => new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short" });

export default function TabResenas({ onOpenChat, onChanged }: { onOpenChat: (dbId: string) => void; onChanged?: () => void }) {
  const [list, setList] = useState<AdminReview[] | null>(null);
  const [filter, setFilter] = useState<"todas" | ReviewStatus>("pending");
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);

  // El aviso se va solo a los pocos segundos.
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 3500);
    return () => clearTimeout(t);
  }, [msg]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin-reviews", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      setList(json.reviews as AdminReview[]);
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "No se pudieron cargar las reseñas.", ok: false });
      setList((l) => l ?? []);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const run = () => { if (alive) load(); };
    run();
    const iv = setInterval(run, 15_000);
    return () => { alive = false; clearInterval(iv); };
  }, [load]);

  async function setStatus(r: AdminReview, status: ReviewStatus) {
    setBusy(r.id); setMsg(null);
    try {
      const res = await fetch(`/api/admin-reviews/${r.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      setList((l) => l?.map((x) => (x.id === r.id ? { ...x, status, moderatedAt: new Date().toISOString() } : x)) ?? l);
      setMsg({ text: status === "approved" ? "Reseña publicada en la web." : status === "hidden" ? "Reseña oculta." : "Reseña devuelta a «Por revisar».", ok: true });
      onChanged?.();
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
    } finally {
      setBusy(null);
    }
  }

  const all = list ?? [];
  const shown = filter === "todas" ? all : all.filter((r) => r.status === filter);
  const published = all.filter((r) => r.status === "approved");
  const avg = published.length ? published.reduce((n, r) => n + r.rating, 0) / published.length : 0;
  const count = (id: "todas" | ReviewStatus) => (id === "todas" ? all.length : all.filter((r) => r.status === id).length);

  return (
    <div className="space-y-5">
      <p className="text-xs" style={{ color: "rgba(255,255,255,0.45)" }}>
        Las deja el cliente al recibir su pedido. Solo se muestran en la web las que <strong className="text-white">tú publicas</strong> y
        que el cliente aceptó publicar.
      </p>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Por revisar", value: count("pending"), color: "#F59E0B" },
          { label: "Publicadas", value: published.length, color: "#22C55E" },
          { label: "Promedio publicado", value: published.length ? `${avg.toFixed(1)} ★` : "—", color: "#F59E0B" },
        ].map((s) => (
          <div key={s.label} className="p-3.5" style={card}>
            <p className="text-[10px] uppercase tracking-[0.12em] font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>{s.label}</p>
            <p className="text-xl font-black mt-1" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={filter === f.id ? { background: "var(--primary)", color: "var(--on-primary)" }
                                   : { background: "rgba(255,255,255,0.04)", color: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.06)" }}>
            {f.label} <span className="opacity-70">({count(f.id)})</span>
          </button>
        ))}
      </div>

      {/* Aviso flotante: no mueve la lista (así no se pulsa otra tarjeta por error). */}
      {msg && (
        <p role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg"
          style={{ color: msg.ok ? "#06210f" : "#fff", background: msg.ok ? "#22C55E" : "#DC2626" }}>
          {msg.text}
        </p>
      )}

      {list === null ? (
        <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>Cargando…</p>
      ) : shown.length === 0 ? (
        <div className="p-8 text-center" style={card}>
          <Star size={22} className="mx-auto mb-2" style={{ color: "rgba(255,255,255,0.25)" }} />
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>
            {filter === "pending" ? "No hay reseñas por revisar." : "No hay reseñas aquí todavía."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((r) => {
            const st = STATUS[r.status];
            return (
              <article key={r.id} className="p-4 space-y-3" style={card}>
                <div className="flex items-start gap-3">
                  {r.hasImage && (
                    <button onClick={() => setZoom(r.id)} className="flex-shrink-0" title="Ver captura">
                      {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada (proxy del panel) */}
                      <img src={`/api/admin-reviews/${r.id}/image`} alt="Captura de la entrega" className="w-20 h-20 object-cover rounded-xl" />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Stars value={r.rating} size={14} />
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ color: st.color, background: st.bg }}>{st.label}</span>
                    </div>
                    <p className="text-sm font-bold text-white mt-1">
                      {r.displayName} <span className="font-normal text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>({r.customerName || r.email})</span>
                    </p>
                    <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.4)" }}>
                      Pedido #{r.orderId}{r.product ? ` · ${r.product}` : ""} · {fmt(r.createdAt)}
                    </p>
                  </div>
                </div>

                {r.comment
                  ? <p className="text-sm whitespace-pre-wrap break-words" style={{ color: "rgba(255,255,255,0.85)" }}>“{r.comment}”</p>
                  : <p className="text-xs italic" style={{ color: "rgba(255,255,255,0.35)" }}>Sin comentario.</p>}

                {!r.consent && (
                  <p className="text-[11px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ color: "#FBBF24", background: "rgba(251,191,36,0.08)" }}>
                    <ShieldAlert size={12} /> El cliente no aceptó que se publique: solo la ves tú.
                  </p>
                )}

                <div className="flex items-center gap-2 flex-wrap">
                  {r.status !== "approved" && r.consent && (
                    <button disabled={busy === r.id} onClick={() => setStatus(r, "approved")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
                      style={{ background: "#22C55E", color: "#06210f" }}>
                      <Eye size={13} /> Publicar
                    </button>
                  )}
                  {r.status !== "hidden" && (
                    <button disabled={busy === r.id} onClick={() => setStatus(r, "hidden")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                      style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.75)", border: "1px solid rgba(255,255,255,0.08)" }}>
                      <EyeOff size={13} /> {r.status === "approved" ? "Quitar de la web" : "Ocultar"}
                    </button>
                  )}
                  {r.status === "hidden" && (
                    <button disabled={busy === r.id} onClick={() => setStatus(r, "pending")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                      style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.75)", border: "1px solid rgba(255,255,255,0.08)" }}>
                      <RotateCcw size={13} /> Volver a revisar
                    </button>
                  )}
                  <button onClick={() => onOpenChat(r.dbId)}
                    className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold"
                    style={{ color: "rgba(255,255,255,0.6)" }}>
                    <MessageCircle size={13} /> Ver chat
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {zoom !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.8)" }}
          onClick={() => setZoom(null)} role="dialog" aria-label="Captura de la entrega">
          {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada (proxy del panel) */}
          <img src={`/api/admin-reviews/${zoom}/image`} alt="Captura de la entrega" className="max-w-full max-h-full rounded-xl" />
        </div>
      )}
    </div>
  );
}
