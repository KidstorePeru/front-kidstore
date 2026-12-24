"use client";
// /resenas — todas las reseñas publicadas de la tienda (dic 2026).
//   ?juego=<slug>     solo las de ese juego
//   ?estrellas=1..5   solo las de esas estrellas
// Orden: destacadas por el equipo → más estrellas → con comentario o captura → más recientes.
// La primera página (sin filtros) llega ya hecha del servidor (`initial`); los filtros se piden desde el navegador.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BadgeCheck, ChevronRight, Loader2, MessageSquareHeart, RotateCw, ShieldCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import UrlParams from "@/components/layout/UrlParams";
import { ChipRow, chipClass } from "@/components/game/GamesGrid";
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

const keyOf = (game: string | null, rating: number | null) => `${game ?? ""}|${rating ?? ""}`;

export default function ReviewsPageClient({ initial }: { initial: ReviewsResponse | null }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const router = useRouter();
  const [params, setParams] = useState("");
  const onParams = useCallback((q: string) => setParams(q), []);
  const search = new URLSearchParams(params);
  const game = search.get("juego");
  const starsParam = Number(search.get("estrellas"));
  const rating = [1, 2, 3, 4, 5].includes(starsParam) ? starsParam : null;
  const key = keyOf(game, rating);

  // head: resumen del juego elegido (sin filtro de estrellas) · all: toda la tienda, para la lista de juegos
  const [head, setHead] = useState<ReviewsResponse | null>(initial);
  const [all, setAll] = useState<ReviewsResponse | null>(initial);
  const [list, setList] = useState<PublicReview[]>(initial?.reviews ?? []);
  const [total, setTotal] = useState(initial?.total ?? 0);
  const [loadedKey, setLoadedKey] = useState<string | null>(initial ? keyOf(null, null) : null); // filtro ya cargado
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [zoom, setZoom] = useState<PublicReview | null>(null);
  const shown = useRef(key); // filtro en pantalla: si cambia mientras llega «Ver más», esa página ya no va aquí
  useEffect(() => { shown.current = key; }, [key]);
  const failed = failedKey === key || !API_URL;
  const loading = loadedKey !== key && !failed;

  useEffect(() => {
    if (!API_URL || loadedKey === key) return;
    let live = true;
    Promise.all([query({ game, rating }), rating ? query({ game, limit: 1 }) : null, game ? query({ limit: 1 }) : null])
      .then(([page, scope, global]) => {
        if (!live) return;
        if (!page) { setFailedKey(key); return; }
        setHead(scope ?? page);
        setAll(global ?? (game ? null : scope ?? page));
        setList(page.reviews);
        setTotal(page.total);
        setFailedKey(null);
        setLoadedKey(key);
      })
      .catch(() => { if (live) setFailedKey(key); });
    return () => { live = false; };
  }, [game, rating, key, loadedKey, attempt]);

  function more() {
    setLoadingMore(true);
    query({ game, rating, offset: list.length })
      .then((page) => { if (page && shown.current === key) { setList((prev) => [...prev, ...page.reviews.filter((r) => !prev.some((x) => x.id === r.id))]); setTotal(page.total); } })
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

  return (
    <>
      <UrlParams onRead={onParams} />
      <Navbar />
      <main className="pb-16" style={{ background: "var(--bg)", minHeight: "70vh" }}>
        <div className="mx-auto max-w-[1200px] px-4 py-6 lg:px-6 lg:py-9">
          <nav aria-label={EN ? "Breadcrumb" : "Ruta"} className="mb-3 flex items-center gap-1.5 text-[13px] text-muted">
            <Link href="/" className="inline-flex min-h-8 items-center hover:underline">{EN ? "Home" : "Inicio"}</Link><ChevronRight size={14} aria-hidden />
            <span aria-current="page">{EN ? "Reviews" : "Reseñas"}</span>
          </nav>
          <header className="mb-6">
            <h1 className="text-[26px] font-bold leading-tight text-ink sm:text-[34px]">
              {gameName ? (EN ? `${gameName} reviews` : `Reseñas de ${gameName}`) : (EN ? "Customer reviews" : "Reseñas de nuestros clientes")}
            </h1>
            <p className="mt-2 flex items-start gap-1.5 text-[15px] leading-snug text-muted">
              <BadgeCheck size={18} className="mt-px flex-shrink-0 text-ok" aria-hidden />
              {EN ? "Real reviews from delivered orders. Only published when the customer agrees." : "Reseñas reales de pedidos entregados. Solo se publican si el cliente lo acepta."}
            </p>
          </header>

          {failed && (
            <div role="alert" className="panel flex flex-col items-center gap-3 p-8 text-center">
              <p className="text-[15px] text-muted">{EN ? "We couldn't load the reviews. Please try again in a moment." : "No pudimos cargar las reseñas. Inténtalo de nuevo en un momento."}</p>
              {API_URL && (
                <button type="button" className="btn btn-secondary" onClick={() => { setFailedKey(null); setAttempt((n) => n + 1); }}>
                  <RotateCw size={17} aria-hidden /> {EN ? "Try again" : "Reintentar"}
                </button>
              )}
            </div>
          )}

          {!head && loading && (
            <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]" role="status" aria-label={EN ? "Loading reviews" : "Cargando reseñas"}>
              <div className="panel h-72 animate-pulse" />
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((n) => <div key={n} className="panel h-44 animate-pulse" />)}</div>
            </div>
          )}

          {head && !failed && (
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
              <aside className="grid gap-4 lg:sticky lg:top-[130px]">
                <div className="panel p-4 sm:p-5">
                  <p className="mb-3 px-2 text-[13px] font-bold text-muted">{gameName ?? (EN ? "Whole store" : "Toda la tienda")}</p>
                  {head.stats.count > 0 ? (
                    <>
                      <ReviewSummary stats={head.stats} EN={EN} active={rating} onPick={(n) => go({ estrellas: n })} compact />
                      <p className="mt-2 px-2 text-xs text-subtle">{EN ? "Tap a bar to see only those reviews." : "Toca una barra para ver solo esas reseñas."}</p>
                    </>
                  ) : (
                    <p className="px-2 text-sm text-muted">{EN ? "No reviews yet." : "Aún no hay reseñas."}</p>
                  )}
                </div>
                <div className="hidden px-2 text-sm leading-relaxed text-muted lg:block"><HowReviews EN={EN} /></div>
              </aside>

              <section aria-label={EN ? "Reviews" : "Reseñas"} aria-busy={loading} className="min-w-0">
                {games.length > 0 && (
                  <ChipRow label={EN ? "Filter by game" : "Filtrar por juego"} className="mb-4">
                    <button type="button" aria-pressed={!game} onClick={() => go({ juego: null, estrellas: null })} className={chipClass(!game)}>
                      {EN ? "All games" : "Todos los juegos"} ({all?.stats.count ?? 0})
                    </button>
                    {games.map((g) => (
                      <button key={g.slug} type="button" aria-pressed={game === g.slug} onClick={() => go({ juego: g.slug, estrellas: null })} className={chipClass(game === g.slug)}>
                        {g.name} ({g.count})
                      </button>
                    ))}
                  </ChipRow>
                )}

                {rating && !loading && (
                  <p className="mb-3 text-sm text-muted" role="status">
                    {EN ? `${countLabel(total, EN)} with ${rating} stars.` : `${countLabel(total, EN)} de ${rating} estrellas.`}{" "}
                    <button type="button" className="min-h-8 font-semibold text-primary underline" onClick={() => go({ estrellas: null })}>{EN ? "Show all" : "Ver todas"}</button>
                  </p>
                )}

                {loading ? (
                  <div className="flex justify-center py-16 text-muted" role="status"><Loader2 className="animate-spin" aria-hidden /><span className="sr-only">{EN ? "Loading" : "Cargando"}</span></div>
                ) : list.length === 0 ? (
                  <div className="panel flex flex-col items-center gap-2 p-8 text-center">
                    <MessageSquareHeart size={30} className="text-star" aria-hidden />
                    <p className="text-[15px] text-muted">
                      {gameName
                        ? (EN ? `No published reviews for ${gameName} yet.` : `Todavía no hay reseñas publicadas de ${gameName}.`)
                        : (EN ? "No published reviews yet." : "Todavía no hay reseñas publicadas.")}
                    </p>
                    {(game || rating) && (
                      <button type="button" className="btn btn-soft btn-sm mt-2 min-h-11" onClick={() => go({ juego: null, estrellas: null })}>{EN ? "See all reviews" : "Ver todas las reseñas"}</button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {list.map((r) => <ReviewCard key={r.id} r={r} EN={EN} onZoom={setZoom} showGame={!game} />)}
                  </div>
                )}

                {!loading && list.length > 0 && list.length < total && (
                  <div className="mt-6 text-center">
                    <button type="button" onClick={more} disabled={loadingMore} className="btn btn-secondary">
                      {loadingMore && <Loader2 size={17} className="animate-spin" aria-hidden />}
                      {EN ? "Show more reviews" : "Ver más reseñas"} ({total - list.length})
                    </button>
                  </div>
                )}

                <div className="mt-8 border-t border-line pt-5 text-sm leading-relaxed text-muted lg:hidden"><HowReviews EN={EN} /></div>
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

function HowReviews({ EN }: { EN: boolean }) {
  return (
    <>
      <p className="flex items-center gap-2 font-bold text-ink"><ShieldCheck size={17} className="text-ok" aria-hidden />{EN ? "How reviews work" : "Cómo funcionan las reseñas"}</p>
      <p className="mt-1.5">{EN ? "Only customers with a delivered order can leave a review, from their order page." : "Solo quien recibió su pedido puede dejar una reseña, desde la página de su pedido."}</p>
      <p className="mt-1.5">{EN ? "We publish good and bad reviews; we only remove insults or personal data." : "Publicamos reseñas buenas y malas; solo quitamos insultos o datos personales."}</p>
    </>
  );
}
