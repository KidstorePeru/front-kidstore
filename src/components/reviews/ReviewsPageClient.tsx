"use client";
// /resenas — todas las reseñas publicadas de la tienda (dic 2026).
//   ?juego=<slug>     solo las de ese juego
//   ?estrellas=1..5   solo las de esas estrellas
// Orden: destacadas por el equipo → más estrellas → con comentario o captura → más recientes.
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, ChevronRight, Loader2, MessageSquareHeart, ShieldCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { ReviewCard, ReviewSummary, ReviewZoom } from "./ReviewParts";
import { API_URL, countLabel, type PublicReview, type ReviewsResponse } from "@/lib/reviews";

const PAGE = 12;

function query(o: { game?: string | null; rating?: number | null; offset?: number; limit?: number }): Promise<ReviewsResponse | null> {
  const q = new URLSearchParams({ limit: String(o.limit ?? PAGE), offset: String(o.offset ?? 0) });
  if (o.game) q.set("game", o.game);
  if (o.rating) q.set("rating", String(o.rating));
  return fetch(`${API_URL}/reviews?${q}`).then((r) => (r.ok ? r.json() : null)).then((j: ReviewsResponse | null) => (j?.success ? j : null));
}

function ReviewsInner() {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const router = useRouter();
  const params = useSearchParams();
  const game = params.get("juego");
  const starsParam = Number(params.get("estrellas"));
  const rating = [1, 2, 3, 4, 5].includes(starsParam) ? starsParam : null;

  const [head, setHead] = useState<ReviewsResponse | null | false>(API_URL ? null : false); // resumen del juego elegido (sin filtro de estrellas)
  const [all, setAll] = useState<ReviewsResponse | null>(null);            // para la lista de juegos (todas)
  const [list, setList] = useState<PublicReview[]>([]);
  const [total, setTotal] = useState(0);
  const key = `${game ?? ""}|${rating ?? ""}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(API_URL ? null : key); // filtro ya cargado
  const [loadingMore, setLoadingMore] = useState(false);
  const loading = loadedKey !== key || loadingMore;
  const [zoom, setZoom] = useState<PublicReview | null>(null);

  useEffect(() => {
    if (!API_URL) return;
    let live = true;
    Promise.all([query({ game, rating }), rating ? query({ game, limit: 1 }) : null, game ? query({ limit: 1 }) : null])
      .then(([page, scope, global]) => {
        if (!live) return;
        if (!page) { setHead(false); setLoadedKey(`${game ?? ""}|${rating ?? ""}`); return; }
        setHead(scope ?? page);
        setAll(global ?? page);
        setList(page.reviews);
        setTotal(page.total);
        setLoadedKey(`${game ?? ""}|${rating ?? ""}`);
      })
      .catch(() => { if (live) { setHead(false); setLoadedKey(`${game ?? ""}|${rating ?? ""}`); } });
    return () => { live = false; };
  }, [game, rating]);

  function more() {
    setLoadingMore(true);
    query({ game, rating, offset: list.length })
      .then((page) => { if (page) { setList((prev) => [...prev, ...page.reviews]); setTotal(page.total); } })
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  }

  function go(next: { juego?: string | null; estrellas?: number | null }) {
    const q = new URLSearchParams();
    const j = next.juego !== undefined ? next.juego : game;
    const e = next.estrellas !== undefined ? next.estrellas : rating;
    if (j) q.set("juego", j);
    if (e) q.set("estrellas", String(e));
    const qs = q.toString(); // (URLSearchParams.size no existe en Safari 16)
    router.replace(`/resenas${qs ? `?${qs}` : ""}`, { scroll: false });
  }

  const games = all ? all.games : [];
  const gameName = game ? games.find((g) => g.slug === game)?.name ?? null : null;
  const allCount = all?.stats.count ?? 0;

  return (
    <>
      <Navbar />
      <main className="pb-16" style={{ background: "var(--bg)", minHeight: "100vh" }}>
        <div className="max-w-[1200px] mx-auto px-4 lg:px-8 py-6 lg:py-8">
          <nav aria-label="breadcrumb" className="flex items-center gap-1.5 text-xs mb-4" style={{ color: "var(--text-subtle)" }}>
            <Link href="/" className="hover:underline">{EN ? "Home" : "Inicio"}</Link><ChevronRight size={12} />
            <span style={{ color: "var(--text-muted)" }}>{EN ? "Reviews" : "Reseñas"}</span>
          </nav>
          <header className="mb-6">
            <h1 className="text-2xl sm:text-3xl font-extrabold" style={{ color: "var(--text)" }}>
              {gameName ? (EN ? `${gameName} reviews` : `Reseñas de ${gameName}`) : (EN ? "Customer reviews" : "Reseñas de nuestros clientes")}
            </h1>
            <p className="text-sm mt-1 flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
              <BadgeCheck size={15} style={{ color: "#059669" }} />
              {EN ? "Real reviews from delivered orders. Only published when the customer agrees." : "Reseñas reales de pedidos entregados. Solo se publican si el cliente lo acepta."}
            </p>
          </header>

          {head === false && (
            <p className="rounded-2xl p-6 text-sm" style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
              {EN ? "We couldn't load the reviews. Please try again in a moment." : "No pudimos cargar las reseñas. Inténtalo de nuevo en un momento."}
            </p>
          )}

          {head === null && (
            <div className="flex items-center justify-center py-20" style={{ color: "var(--text-muted)" }}><Loader2 className="animate-spin" /></div>
          )}

          {head && (
            <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">
              <aside className="lg:sticky lg:top-[130px] space-y-4">
                <div className="rounded-2xl p-5" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                  <p className="text-xs font-bold uppercase tracking-wide mb-3" style={{ color: "var(--text-subtle)" }}>
                    {gameName ?? (EN ? "Whole store" : "Toda la tienda")}
                  </p>
                  {head.stats.count > 0 ? (
                    <>
                      <ReviewSummary stats={head.stats} EN={EN} active={rating} onPick={(n) => go({ estrellas: n })} compact />
                      <p className="text-[11px] mt-3" style={{ color: "var(--text-subtle)" }}>
                        {EN ? "Tap a bar to see only those reviews." : "Toca una barra para ver solo esas reseñas."}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>{EN ? "No reviews yet." : "Aún no hay reseñas."}</p>
                  )}
                </div>
                <div className="rounded-2xl p-5 text-sm space-y-2" style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-muted)" }}>
                  <p className="font-bold flex items-center gap-2" style={{ color: "var(--text)" }}><ShieldCheck size={16} style={{ color: "#059669" }} />{EN ? "How reviews work" : "Cómo funcionan las reseñas"}</p>
                  <p>{EN ? "Only customers with a delivered order can leave a review, from their order page." : "Solo quien recibió su pedido puede dejar una reseña, desde la página de su pedido."}</p>
                  <p>{EN ? "We publish good and bad reviews; we only remove insults or personal data." : "Publicamos reseñas buenas y malas; solo quitamos insultos o datos personales."}</p>
                </div>
              </aside>

              <section aria-label={EN ? "Reviews" : "Reseñas"}>
                {games.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    <Chip on={!game} onClick={() => go({ juego: null, estrellas: null })}>
                      {EN ? "All games" : "Todos los juegos"} <small>({allCount})</small>
                    </Chip>
                    {games.map((g) => (
                      <Chip key={g.slug} on={game === g.slug} onClick={() => go({ juego: g.slug, estrellas: null })}>
                        {g.name} <small>({g.count})</small>
                      </Chip>
                    ))}
                  </div>
                )}

                {rating && (
                  <p className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>
                    {EN ? `${countLabel(total, EN)} with ${rating} stars.` : `${countLabel(total, EN)} de ${rating} estrellas.`}{" "}
                    <button className="font-semibold underline" style={{ color: "var(--primary)" }} onClick={() => go({ estrellas: null })}>
                      {EN ? "Show all" : "Ver todas"}
                    </button>
                  </p>
                )}

                {list.length === 0 && !loading ? (
                  <div className="rounded-2xl p-8 text-center" style={{ background: "var(--card)", border: "1px solid var(--border)" }}>
                    <MessageSquareHeart size={28} className="mx-auto mb-2" style={{ color: "#F59E0B" }} />
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                      {gameName
                        ? (EN ? `No published reviews for ${gameName} yet.` : `Todavía no hay reseñas publicadas de ${gameName}.`)
                        : (EN ? "No published reviews yet." : "Todavía no hay reseñas publicadas.")}
                    </p>
                    {game && (
                      <button className="mt-3 text-sm font-semibold underline" style={{ color: "var(--primary)" }} onClick={() => go({ juego: null, estrellas: null })}>
                        {EN ? "See all reviews" : "Ver todas las reseñas"}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {list.map((r) => <ReviewCard key={r.id} r={r} EN={EN} onZoom={setZoom} showGame={!game} />)}
                  </div>
                )}

                {list.length < total && (
                  <div className="mt-5 text-center">
                    <button onClick={more} disabled={loading}
                      className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold disabled:opacity-60"
                      style={{ background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)" }}>
                      {loading && <Loader2 size={15} className="animate-spin" />}
                      {EN ? "Show more reviews" : "Ver más reseñas"} ({total - list.length})
                    </button>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </main>
      <Footer />
      <ReviewZoom r={zoom} EN={EN} onClose={() => setZoom(null)} />
    </>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on}
      className="flex-shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors [&_small]:font-normal [&_small]:opacity-70"
      style={on
        ? { background: "var(--primary)", color: "var(--on-primary, #fff)", border: "1px solid var(--primary)" }
        : { background: "var(--card)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
      {children}
    </button>
  );
}

export default function ReviewsPageClient() {
  return (
    <Suspense fallback={null}>
      <ReviewsInner />
    </Suspense>
  );
}
