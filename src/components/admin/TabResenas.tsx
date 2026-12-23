"use client";
// Panel → Reseñas: las deja el cliente en "Mi pedido" después de la entrega. Si aceptó publicarla,
// sale sola en la web (buena o mala); solo se retienen ("Por revisar") las que podrían tener insultos
// o datos personales. Sin su permiso queda privada. Cada reseña sale en la página del juego de su
// pedido (y en /resenas). "Destacar" la pone primero; "Quitar de la web" la oculta.
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Eye, EyeOff, MessageCircle, Pin, PinOff, RotateCcw, ShieldAlert, Star } from "lucide-react";
import Stars from "@/components/reviews/Stars";
import { RatingBars } from "@/components/reviews/ReviewParts";

type ReviewStatus = "pending" | "approved" | "hidden" | "private";
interface AdminReview {
  id: number; rating: number; comment: string; displayName: string; product: string | null;
  consent: boolean; status: ReviewStatus; createdAt: string; moderatedAt: string | null;
  hasImage: boolean; dbId: string; orderId: string; customerName: string; email: string;
  games: string[]; featured: boolean; flag: string | null;
}

/** Por qué se retuvo (back/src/lib/reviewCheck.js). */
const FLAGS: Record<string, string> = {
  insulto: "posible insulto", correo: "tiene un correo", enlace: "tiene un enlace", numero: "tiene un número largo (teléfono, DNI o ID)",
};

/** Slug del juego → nombre (igual que back/src/lib/reviewGames.js). */
const GAME_NAMES: Record<string, string> = {
  fortnite: "Fortnite", "wild-rift": "Wild Rift", "marvel-rivals": "Marvel Rivals", "pokemon-go": "Pokémon GO",
  roblox: "Roblox", "genshin-impact": "Genshin Impact", "zenless-zone-zero": "Zenless Zone Zero",
  "honkai-star-rail": "Honkai: Star Rail", "wuthering-waves": "Wuthering Waves", "honor-of-kings": "Honor of Kings",
  "free-fire": "Free Fire", "blood-strike": "Blood Strike", "mobile-legends": "Mobile Legends", "stumble-guys": "Stumble Guys",
  "team-fight-tactics": "Teamfight Tactics", discord: "Discord", "rocket-league": "Rocket League",
};

const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16 };
const STATUS: Record<ReviewStatus, { label: string; color: string; bg: string }> = {
  pending:  { label: "Por revisar", color: "#F59E0B", bg: "rgba(245,158,11,0.12)" },
  approved: { label: "Publicada",   color: "#22C55E", bg: "rgba(34,197,94,0.12)" },
  hidden:   { label: "Oculta",      color: "rgba(255,255,255,0.5)", bg: "rgba(255,255,255,0.06)" },
  private:  { label: "Privada",     color: "#93C5FD", bg: "rgba(147,197,253,0.10)" },
};
const FILTERS: { id: "todas" | ReviewStatus; label: string }[] = [
  { id: "pending", label: "Por revisar" }, { id: "approved", label: "Publicadas" }, { id: "hidden", label: "Ocultas" },
  { id: "private", label: "Privadas" }, { id: "todas", label: "Todas" },
];
const fmt = (iso: string) => new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", dateStyle: "medium", timeStyle: "short" });

export default function TabResenas({ onOpenChat, onChanged }: { onOpenChat: (dbId: string) => void; onChanged?: () => void }) {
  const [list, setList] = useState<AdminReview[] | null>(null);
  const [filter, setFilter] = useState<"todas" | ReviewStatus | null>(null); // null = aún no elegido
  const [busy, setBusy] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [game, setGame] = useState("todos");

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
      const reviews = json.reviews as AdminReview[];
      setList(reviews);
      setFilter((f) => f ?? (reviews.some((r) => r.status === "pending") ? "pending" : "approved"));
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
      const next = (json.status as ReviewStatus) || status;
      setList((l) => l?.map((x) => (x.id === r.id ? { ...x, status: next, featured: next === "approved" && x.featured, moderatedAt: new Date().toISOString() } : x)) ?? l);
      setMsg({ text: next === "approved" ? "Reseña publicada en la web." : next === "hidden" ? "Reseña oculta: ya no sale en la web." : next === "private" ? "Reseña devuelta (privada: el cliente no aceptó publicarla)." : "Reseña devuelta a «Por revisar».", ok: true });
      onChanged?.();
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
    } finally {
      setBusy(null);
    }
  }

  async function setFeatured(r: AdminReview, featured: boolean) {
    setBusy(r.id); setMsg(null);
    try {
      const res = await fetch(`/api/admin-reviews/${r.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ featured }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      setList((l) => l?.map((x) => (x.id === r.id ? { ...x, featured } : x)) ?? l);
      setMsg({ text: featured ? "Destacada: sale primero en la web." : "Ya no está destacada.", ok: true });
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
    } finally {
      setBusy(null);
    }
  }

  const all = (list ?? []).filter((r) => game === "todos" || (game === "sin-juego" ? r.games.length === 0 : r.games.includes(game)));
  const shown = filter === "todas" || filter === null ? all : all.filter((r) => r.status === filter);
  const published = all.filter((r) => r.status === "approved");
  const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } as Record<1 | 2 | 3 | 4 | 5, number>;
  for (const r of published) dist[r.rating as 1 | 2 | 3 | 4 | 5] += 1;
  const gamesInList = [...new Set((list ?? []).flatMap((r) => r.games))].filter((g) => GAME_NAMES[g]);
  const avg = published.length ? published.reduce((n, r) => n + r.rating, 0) / published.length : 0;
  const count = (id: "todas" | ReviewStatus) => (id === "todas" ? all.length : all.filter((r) => r.status === id).length);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl p-4 text-[13px] leading-relaxed space-y-1" style={{ ...card, color: "rgba(255,255,255,0.7)" }}>
        <p className="font-bold text-white">¿Qué hago aquí?</p>
        <p>Las reseñas <strong className="text-white">se publican solas</strong>, buenas o malas, si el cliente aceptó. Solo esperan en <strong className="text-white">Por revisar</strong> las que podrían tener
          insultos o datos personales (teléfono, correo, enlace): <strong className="text-white">Publicar</strong> si están bien u <strong className="text-white">Ocultar</strong> si no.</p>
        <p>Cada reseña sale en la página del juego que compró el cliente y en <a href="/resenas" target="_blank" className="underline text-white">la página de reseñas</a>.
          <strong className="text-white"> Destacar</strong> la pone primero; <strong className="text-white">Quitar de la web</strong> la oculta. Las privadas (el cliente no aceptó publicarlas) solo las ves tú.</p>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)]">
        {[
          { label: "Por revisar", value: count("pending"), color: "#F59E0B" },
          { label: "Publicadas", value: published.length, color: "#22C55E" },
          { label: "Promedio publicado", value: published.length ? `${avg.toFixed(1)} ★` : "—", color: "#F59E0B" },
        ].map((s) => (
          <div key={s.label} className="p-3 sm:p-3.5 min-w-0" style={card}>
            <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.08em] sm:tracking-[0.12em] font-bold leading-tight" style={{ color: "rgba(255,255,255,0.55)" }}>{s.label}</p>
            <p className="text-xl sm:text-2xl font-black mt-1" style={{ color: s.color }}>{s.value}</p>
          </div>
        ))}
        <div className="p-3.5 col-span-3 md:col-span-1" style={card}>
          <p className="text-[11px] uppercase tracking-[0.12em] font-bold mb-2" style={{ color: "rgba(255,255,255,0.55)" }}>Publicadas por estrellas</p>
          <RatingBars dist={dist} total={published.length} EN={false} />
        </div>
      </div>

      <label className="flex items-center gap-2 text-[13px]" style={{ color: "rgba(255,255,255,0.7)" }}>
        Juego:
        <select value={game} onChange={(e) => setGame(e.target.value)}
          className="px-3 py-1.5 rounded-lg text-base sm:text-[13px] text-white outline-none" style={{ ...card, borderRadius: 10 }}>
          <option value="todos">Todos los juegos</option>
          {gamesInList.map((g) => <option key={g} value={g}>{GAME_NAMES[g]}</option>)}
          <option value="sin-juego">Sin juego reconocido</option>
        </select>
      </label>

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
        <p className="text-sm" style={{ color: "rgba(255,255,255,0.7)" }}>Cargando…</p>
      ) : shown.length === 0 ? (
        <div className="p-8 text-center" style={card}>
          <Star size={22} className="mx-auto mb-2" style={{ color: "rgba(255,255,255,0.5)" }} />
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.5)" }}>
            {filter === "pending" ? "No hay reseñas por revisar: todo está publicado." : "No hay reseñas aquí todavía."}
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
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ color: st.color, background: st.bg }}>{st.label}</span>
                      {r.featured && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1" style={{ color: "#FBBF24", background: "rgba(251,191,36,0.12)" }}><Pin size={11} /> Destacada</span>}
                      {r.games.map((g) => (
                        <span key={g} className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={{ color: "#C4B5FD", background: "rgba(167,139,250,0.12)" }}>{GAME_NAMES[g] ?? g}</span>
                      ))}
                    </div>
                    <p className="text-sm font-bold text-white mt-1">
                      {r.displayName} <span className="font-normal text-xs" style={{ color: "rgba(255,255,255,0.7)" }}>({r.customerName || r.email})</span>
                    </p>
                    <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.7)" }}>
                      Pedido #{r.orderId}{r.product ? ` · ${r.product}` : ""} · {fmt(r.createdAt)}
                    </p>
                  </div>
                </div>

                {r.comment
                  ? <p className="text-sm whitespace-pre-wrap break-words" style={{ color: "rgba(255,255,255,0.85)" }}>“{r.comment}”</p>
                  : <p className="text-xs italic" style={{ color: "rgba(255,255,255,0.6)" }}>Sin comentario.</p>}

                {!r.consent && (
                  <p className="text-[11px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ color: "#93C5FD", background: "rgba(147,197,253,0.08)" }}>
                    <ShieldAlert size={12} /> El cliente no aceptó que se publique: solo la ves tú.
                  </p>
                )}
                {r.status === "pending" && r.flag && (
                  <p className="text-[11px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg" style={{ color: "#FBBF24", background: "rgba(251,191,36,0.08)" }}>
                    <ShieldAlert size={12} /> Retenida: {FLAGS[r.flag] ?? r.flag}. Léela antes de publicarla.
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
                  {r.status !== "hidden" && r.status !== "private" && (
                    <button disabled={busy === r.id} onClick={() => setStatus(r, "hidden")}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                      style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.75)", border: "1px solid rgba(255,255,255,0.08)" }}>
                      <EyeOff size={13} /> {r.status === "approved" ? "Quitar de la web" : "Ocultar"}
                    </button>
                  )}
                  {r.status === "approved" && (
                    <button disabled={busy === r.id} onClick={() => setFeatured(r, !r.featured)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                      style={{ background: "rgba(251,191,36,0.10)", color: "#FBBF24", border: "1px solid rgba(251,191,36,0.3)" }}>
                      {r.featured ? <><PinOff size={13} /> Quitar destacada</> : <><Pin size={13} /> Destacar</>}
                    </button>
                  )}
                  {r.status === "approved" && r.games[0] && (
                    <a href={`/resenas?juego=${r.games[0]}`} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold" style={{ color: "rgba(255,255,255,0.7)" }}>
                      <ExternalLink size={13} /> Ver en la web
                    </a>
                  )}
                  {r.status === "hidden" && r.consent && (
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
