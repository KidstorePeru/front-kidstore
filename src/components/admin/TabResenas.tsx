"use client";
// Panel → Reseñas: las deja el cliente en "Mi pedido" después de la entrega. Si aceptó publicarla,
// sale sola en la web (buena o mala); solo se retienen ("Por revisar") las que podrían tener insultos
// o datos personales. Sin su permiso queda privada. Cada reseña sale en la página del juego de su
// pedido (y en /resenas). "Destacar" la pone primero; "Quitar de la web" la oculta.
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Eye, EyeOff, Loader2, Lock, MessageCircle, Pin, PinOff, RotateCcw, ShieldAlert, Star } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import Stars from "@/components/reviews/Stars";
import { RatingBars } from "@/components/reviews/ReviewParts";
import { toneBox, type Tone } from "@/lib/tones";
import { adminFetch } from "./panel/api";
import { snack } from "./panel/ask";
import { Tag } from "./panel/status";
import { Chips, Empty, Help, LoadError, Loading } from "./panel/ui";

type ReviewStatus = "pending" | "approved" | "hidden" | "private";
type Dist = Record<1 | 2 | 3 | 4 | 5, number>;
/** Cuentas de TODAS las reseñas (la lista puede traer solo las más recientes). Un servidor anterior no las manda. */
interface Stats { total: number; byStatus: Record<ReviewStatus, number>; dist: Dist; avg: number }
/** De los pedidos entregados, cuántos dejaron reseña (últimos 30 días, esta semana y la anterior) y qué trajo el recordatorio. */
type Part = { delivered: number; reviewed: number };
interface Asks extends Part { week: Part; before: Part; asked: number; askedReviewed: number }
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
  "team-fight-tactics": "Teamfight Tactics", "league-of-legends": "League of Legends", "brawl-stars": "Brawl Stars", discord: "Discord", "rocket-league": "Rocket League", tiktok: "TikTok",
};

const STATUS: Record<ReviewStatus, { label: string; tone: Tone }> = {
  pending: { label: "Por revisar", tone: "warn" }, approved: { label: "Publicada", tone: "ok" }, hidden: { label: "Oculta", tone: "gray" }, private: { label: "Privada", tone: "info" },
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
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [game, setGame] = useState("todos");
  const [stats, setStats] = useState<Stats | null>(null);
  const [asks, setAsks] = useState<Asks | null>(null);
  const [adding, setAdding] = useState(false);

  /** Las primeras (las retenidas y las más recientes) o, desde `offset`, las que siguen. */
  const load = useCallback(async (offset = 0) => {
    try {
      const res = await adminFetch(`/api/admin-reviews${offset ? `?offset=${offset}` : ""}`);
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const reviews = json.reviews as AdminReview[], ids = new Set(reviews.map((r) => r.id));
      setStats(json.stats ?? null); setAsks(json.asks ?? null); setFailed(false);
      // Se conservan las antiguas que ya se habían traído.
      setList((l) => { const rest = (l ?? []).filter((r) => !ids.has(r.id)); return !json.stats ? reviews : offset ? [...rest, ...reviews] : [...reviews, ...rest]; });
      setFilter((f) => f ?? (reviews.some((r) => r.status === "pending") ? "pending" : "approved"));
      return true;
    } catch { setFailed(true); return false; } // se conserva lo que ya se veía
  }, []);
  async function loadMore() {
    setAdding(true);
    if (!(await load(list?.length ?? 0))) snack({ text: "No se pudieron traer las reseñas más antiguas. Inténtalo de nuevo.", ok: false });
    setAdding(false);
  }

  useEffect(() => {
    let alive = true;
    const run = () => { if (alive) load(); };
    run();
    const iv = setInterval(run, 15_000);
    return () => { alive = false; clearInterval(iv); };
  }, [load]);

  async function setStatus(r: AdminReview, status: ReviewStatus) {
    setBusy(r.id);
    try {
      const res = await adminFetch(`/api/admin-reviews/${r.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const next = (json.status as ReviewStatus) || status;
      setList((l) => l?.map((x) => (x.id === r.id ? { ...x, status: next, featured: next === "approved" && x.featured, moderatedAt: new Date().toISOString() } : x)) ?? l);
      snack({ text: next === "approved" ? "Reseña publicada en la web." : next === "hidden" ? "Reseña oculta: ya no sale en la web." : next === "private" ? "Reseña devuelta (privada: el cliente no aceptó publicarla)." : "Reseña devuelta a «Por revisar».", ok: true });
      void load(); // el promedio y las cuentas
      onChanged?.();
    } catch (e) {
      snack({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
    } finally {
      setBusy(null);
    }
  }

  async function setFeatured(r: AdminReview, featured: boolean) {
    setBusy(r.id);
    try {
      const res = await adminFetch(`/api/admin-reviews/${r.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ featured }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      setList((l) => l?.map((x) => (x.id === r.id ? { ...x, featured } : x)) ?? l);
      snack({ text: featured ? "Destacada: sale primero en la web." : "Ya no está destacada.", ok: true });
    } catch (e) {
      snack({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
    } finally {
      setBusy(null);
    }
  }

  const all = (list ?? []).filter((r) => game === "todos" || (game === "sin-juego" ? r.games.length === 0 : r.games.includes(game)));
  const shown = filter === "todas" || filter === null ? all : all.filter((r) => r.status === filter);
  const published = all.filter((r) => r.status === "approved");
  // Las cuentas son las del servidor (de todas las reseñas); por juego, las de la lista.
  const real = game === "todos" ? stats : null, more = !!stats && !!list && list.length < stats.total;
  const own: Dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const r of published) own[r.rating as keyof Dist] += 1;
  const dist = real?.dist ?? own;
  const nPublished = real?.byStatus.approved ?? published.length;
  const gamesInList = [...new Set((list ?? []).flatMap((r) => r.games))].filter((g) => GAME_NAMES[g]);
  const avg = real?.avg ?? (published.length ? published.reduce((n, r) => n + r.rating, 0) / published.length : 0);
  const count = (id: "todas" | ReviewStatus) => (id === "todas" ? real?.total ?? all.length : real?.byStatus[id] ?? all.filter((r) => r.status === id).length);

  return (
    <div className="mx-auto max-w-[1280px] space-y-4">
      <Help title="Cómo funcionan las reseñas">
        <p>Se piden solas al entregar (estrellas en su pedido, en el chat y en el correo) y, si no la deja, <b>se la recordamos una vez</b> al día siguiente. Se <b>publican solas</b>, buenas o malas, si el cliente eligió «Publicar mi reseña». Solo esperan en <b>Por revisar</b> las que podrían tener insultos o datos personales (teléfono, correo, enlace): <b>Publicar</b> si están bien u <b>Ocultar</b> si no.</p>
        <p>Cada una sale en la página del juego que compró y en <a href="/resenas" target="_blank" className="font-semibold text-primary underline underline-offset-2">la página de reseñas</a>. <b>Destacar</b> la pone primero; <b>Quitar de la web</b> la oculta. Las privadas (el cliente no aceptó publicarlas) solo las ves tú.</p>
      </Help>

      {list === null ? (failed ? <LoadError what="las reseñas" onRetry={() => void load()} /> : <Loading label="Cargando las reseñas…" n={3} h={150} />) : (
        <>
          <section className="panel grid items-center gap-x-10 gap-y-4 p-4 sm:grid-cols-[auto_minmax(0,1fr)] lg:p-5 xl:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex items-center gap-4 sm:block sm:text-center">
              <p className="text-[40px] font-bold leading-none tracking-tight text-ink">{nPublished ? avg.toFixed(1) : "—"}</p>
              <div className="sm:mt-2"><Stars value={Math.round(avg)} size={16} /><p className="mt-1 text-[13px] text-muted">{nPublished === 1 ? "1 publicada" : `${nPublished} publicadas`}</p></div>
            </div>
            <div className="min-w-0 max-w-xl"><RatingBars dist={dist} total={nPublished} EN={false} /></div>
            {!!asks?.delivered && <AskRate asks={asks} />}
          </section>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Chips label="Estado de la reseña" value={filter ?? "approved"} onChange={setFilter} options={FILTERS.map((f) => ({ ...f, n: count(f.id) }))} />
            <label className="flex flex-shrink-0 items-center gap-2 text-[13px] font-semibold text-muted">Juego
              <select value={game} onChange={(e) => setGame(e.target.value)} className="field min-h-11 py-2 max-lg:flex-1 lg:w-56">
                <option value="todos">Todos los juegos</option>
                {gamesInList.map((g) => <option key={g} value={g}>{GAME_NAMES[g]}</option>)}
                <option value="sin-juego">Sin juego reconocido</option>
              </select>
            </label>
          </div>

          {game !== "todos" && more && <p className="text-[13px] text-muted">Por juego se cuentan las {list.length} reseñas más recientes de {stats.total}.</p>}

          {!shown.length ? (
            <Empty Icon={Star} title={filter === "pending" ? "Nada por revisar" : "No hay reseñas aquí"} text={filter === "pending" ? "Todo lo que se podía publicar ya está en la web." : "Prueba con otro estado u otro juego."} />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {shown.map((r) => {
                const st = STATUS[r.status], working = busy === r.id;
                return (
                  <article key={r.id} className="panel flex flex-col p-4">
                    <div className="flex items-start gap-3.5">
                      {r.hasImage && (
                        <button type="button" onClick={() => setZoom(r.id)} aria-label={`Ver la captura de la reseña de ${r.displayName}`} className="flex-shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-line">
                          {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada (proxy del panel) */}
                          <img src={`/api/admin-reviews/${r.id}/image`} alt="" loading="lazy" className="h-20 w-20 object-cover" />
                        </button>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2"><Stars value={r.rating} size={16} /><Tag t={st.tone}>{st.label}</Tag>{r.featured && <Tag t="primary"><Pin size={13} aria-hidden /> Destacada</Tag>}</div>
                        <p className="mt-1.5 truncate text-sm font-bold text-ink">{r.displayName} <span className="font-normal text-muted">({r.customerName || r.email})</span></p>
                        <p className="text-[13px] text-subtle">Pedido #{r.orderId} · {fmt(r.createdAt)}</p>
                        <p className="truncate text-[13px] text-muted">{[...r.games.map((g) => GAME_NAMES[g] ?? g), r.product].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    {r.comment ? <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">“{r.comment}”</p> : <p className="mt-3 text-[13px] text-subtle">No escribió comentario.</p>}
                    {!r.consent && <p className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]" style={toneBox("info")}><Lock size={15} aria-hidden className="flex-shrink-0" /> <span className="text-ink">El cliente no aceptó que se publique: solo la ves tú.</span></p>}
                    {r.status === "pending" && r.flag && <p className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px]" style={toneBox("warn")}><ShieldAlert size={15} aria-hidden className="flex-shrink-0" /> <span className="text-ink">Retenida: {FLAGS[r.flag] ?? "puede tener datos personales"}. Léela antes de publicarla.</span></p>}

                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-4 max-sm:[&_.btn]:min-h-11">
                      {r.status !== "approved" && r.consent && <button type="button" disabled={working} onClick={() => setStatus(r, "approved")} className="btn btn-success btn-sm"><Eye size={15} aria-hidden /> Publicar</button>}
                      {r.status === "approved" && (
                        <button type="button" disabled={working} onClick={() => setFeatured(r, !r.featured)} className="btn btn-soft btn-sm">
                          {r.featured ? <><PinOff size={15} aria-hidden /> Quitar destacada</> : <><Pin size={15} aria-hidden /> Destacar</>}
                        </button>
                      )}
                      {r.status !== "hidden" && r.status !== "private" && <button type="button" disabled={working} onClick={() => setStatus(r, "hidden")} className="btn btn-secondary btn-sm"><EyeOff size={15} aria-hidden /> {r.status === "approved" ? "Quitar de la web" : "Ocultar"}</button>}
                      {r.status === "hidden" && r.consent && <button type="button" disabled={working} onClick={() => setStatus(r, "pending")} className="btn btn-secondary btn-sm"><RotateCcw size={15} aria-hidden /> Volver a revisar</button>}
                      <span className="ml-auto flex [&_.btn]:px-2.5">
                        {r.status === "approved" && r.games[0] && <a href={`/resenas?juego=${r.games[0]}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={15} aria-hidden /> Ver en la web</a>}
                        <button type="button" onClick={() => onOpenChat(r.dbId)} className="btn btn-ghost btn-sm"><MessageCircle size={15} aria-hidden /> Ver chat</button>
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          {more && shown.length < (game === "todos" ? count(filter ?? "approved") : Infinity) && (
            <div className="flex justify-center pt-2">
              <button type="button" disabled={adding} onClick={() => void loadMore()} className="btn btn-secondary">{adding && <Loader2 size={16} aria-hidden className="animate-spin" />} Ver reseñas más antiguas</button>
            </div>
          )}
        </>
      )}

      <Dialog open={zoom !== null} onClose={() => setZoom(null)} title="Captura de la entrega" width={760} bodyClassName="p-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada (proxy del panel) */}
        {zoom !== null && <img src={`/api/admin-reviews/${zoom}/image`} alt="Captura de la entrega que subió el equipo" className="mx-auto max-h-[75dvh] rounded-lg object-contain" />}
      </Dialog>
    </div>
  );
}

const pct = (p: Part) => (p.delivered ? `${Math.round((p.reviewed / p.delivered) * 100)} %` : "—");

/** Para saber si pedirla al entregar funciona. */
function AskRate({ asks }: { asks: Asks }) {
  const row = (label: string, p: Part) => (
    <li className="flex items-baseline justify-between gap-3"><span className="text-muted">{label}</span><span className="whitespace-nowrap tabular-nums text-ink"><b>{pct(p)}</b> · {p.reviewed} de {p.delivered}</span></li>
  );
  return (
    <div className="min-w-0 border-t border-line pt-4 sm:col-span-2 xl:col-span-1 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
      <p className="text-sm font-bold text-ink">Cuántos dejan reseña</p>
      <p className="text-[13px] text-muted">De los pedidos entregados.</p>
      <ul className="mt-2 space-y-1.5 text-[13px]">
        {row("Últimos 30 días", asks)}
        {row("Últimos 7 días", asks.week)}
        {row("Los 7 días anteriores", asks.before)}
        <li className="flex items-baseline justify-between gap-3"><span className="text-muted">Recordatorios enviados</span><span className="text-right tabular-nums text-ink"><b>{asks.asked}</b>{asks.asked > 0 && ` · ${asks.askedReviewed === 1 ? "1 dejó reseña" : `${asks.askedReviewed} dejaron reseña`}`}</span></li>
      </ul>
    </div>
  );
}
