"use client";

import { Fragment, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, MessageCircle, PackageSearch, Search, SearchX, X } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey } from "@/config/visibility";
import { games } from "@/data";
import { normalizeText } from "@/lib/search";
import { SeasonSky } from "@/seasons/decor";
import { faqList, type Faq } from "./questions";

const GROUPS = [
  { id: "all",      es: "Todas",     en: "All" },
  { id: "general",  es: "General",   en: "General" },
  { id: "payment",  es: "Pagos",     en: "Payments" },
  { id: "delivery", es: "Entrega",   en: "Delivery" },
  { id: "security", es: "Seguridad", en: "Security" },
];
const TRY = { es: ["Yape", "Cuánto demora", "Devolución", "Contraseña"], en: ["PayPal", "How long", "Refund", "Password"] };

const FILLER = new Set(["como", "para", "puedo", "puede", "quiero", "tengo", "cuando", "donde", "cual", "esta", "este", "with", "what", "when", "where", "have", "does", "this", "that", "from", "your"]);

export default function FaqPage() {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");

  const faqs = useMemo(() => faqList(EN, games.filter((g) => isVisible(gameKey(g.slug))).map((g) => g.slug)), [EN, isVisible]);
  // Datos estructurados FAQPage: las mismas preguntas y respuestas que se ven en la página.
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }).replace(/</g, "\\u003c");

  // Se busca sin tildes en la pregunta, la respuesta y sus sinónimos, y en todos los temas.
  const words = useMemo(() => normalizeText(query).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 1), [query]);
  const searching = words.length > 0;
  const index = faqs.map((f) => ({ f, q: normalizeText(f.q), all: normalizeText(`${f.q} ${f.keys} ${f.a}`) }));
  const exact = index.filter((x) => words.every((w) => x.all.includes(w)));
  // Si ninguna lo tiene todo («reembolso paypal»), las que más se parecen por sus palabras con sentido.
  const strong = words.filter((w) => w.length > 3 && !FILLER.has(w));
  const near = exact.length ? [] : index.filter((x) => strong.some((w) => x.q.includes(w) || normalizeText(x.f.keys).includes(w)));
  const shown = searching
    ? [...(exact.length ? exact : near)].sort((a, b) => score(b) - score(a)).slice(0, exact.length ? undefined : 3).map((x) => x.f)
    : faqs.filter((f) => group === "all" || f.category === group);
  // Primero las que lo dicen en la pregunta; luego las que lo tienen como tema.
  function score(x: { f: Faq; q: string }) {
    const keys = normalizeText(x.f.keys);
    return words.reduce((n, w) => n + (x.q.includes(w) ? 2 : 0) + (keys.includes(w) ? 1 : 0), 0);
  }

  return (
    <>
      <Navbar />
      <main className="min-h-dvh bg-page">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

        <div className="season-band relative overflow-hidden text-white" style={{ background: "var(--brand-panel)" }}>
          <SeasonSky variant="band" />
          <div className="relative z-10 mx-auto max-w-[1240px] px-4 py-9 sm:py-14 lg:px-8">
            <h1 className="season-title font-readex text-[28px] font-bold leading-tight sm:text-4xl">{EN ? "Frequently asked questions" : "Preguntas frecuentes"}</h1>
            <p className="mt-2 text-base text-white/90">{EN ? "Everything you need to know before placing your order" : "Todo lo que necesitas saber antes de hacer tu pedido"}</p>
            <div className="relative mt-6 max-w-2xl">
              <Search size={20} className="pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 text-[#4B5563]" aria-hidden />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="search"
                aria-label={EN ? "Search questions" : "Buscar preguntas"} placeholder={EN ? "Type your question" : "Escribe tu duda"}
                className="h-14 w-full rounded-xl border-0 bg-white pl-12 pr-14 text-base text-[#161020] placeholder:text-[#5B6475] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white [&::-webkit-search-cancel-button]:hidden" />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label={EN ? "Clear search" : "Borrar búsqueda"}
                  className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#4B5563] hover:text-[#161020]"><X size={20} aria-hidden /></button>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(EN ? TRY.en : TRY.es).map((t) => (
                <button key={t} type="button" onClick={() => setQuery(t)} className="min-h-10 rounded-full border border-white/35 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-white/15">{t}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[1240px] px-4 py-6 sm:py-8 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:py-10">
          <div role="group" aria-label={EN ? "Topics" : "Temas"}
            className={`-mx-4 mb-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 lg:sticky lg:top-32 lg:mb-0 lg:flex lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0 [&::-webkit-scrollbar]:hidden ${searching ? "hidden" : "flex"}`}>
            {GROUPS.map((g) => {
              const on = !searching && group === g.id;
              return (
                <button key={g.id} type="button" aria-pressed={on} onClick={() => { setGroup(g.id); setQuery(""); }}
                  className={`flex min-h-11 flex-shrink-0 items-center justify-between gap-3 rounded-full border px-4 text-sm font-semibold transition-colors lg:rounded-xl lg:text-[15px] ${on ? "border-primary bg-primary text-on-primary" : "border-line bg-card text-muted hover:border-primary hover:text-ink lg:border-transparent lg:bg-transparent lg:hover:border-transparent lg:hover:bg-card-hover"}`}>
                  {EN ? g.en : g.es}
                  <span className="hidden text-[13px] font-medium tabular-nums lg:inline">{g.id === "all" ? faqs.length : faqs.filter((f) => f.category === g.id).length}</span>
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            {searching && (
              <p role="status" className="mb-4 text-[15px] text-muted">
                {shown.length === 0 ? "" : near.length ? (EN ? "No exact match. This is the closest we have:" : "No hay una respuesta exacta. Esto es lo más parecido:") : EN ? <><strong className="text-ink">{shown.length}</strong> {shown.length === 1 ? "answer" : "answers"} for “{query.trim()}”</>
                  : <><strong className="text-ink">{shown.length}</strong> {shown.length === 1 ? "respuesta" : "respuestas"} para «{query.trim()}»</>}
              </p>
            )}

            {shown.length === 0 ? (
              <div role="status" className="panel px-5 py-12 text-center">
                <SearchX size={36} className="mx-auto text-subtle" aria-hidden />
                <p className="mt-3 text-lg font-bold text-ink">{EN ? `Nothing for “${query.trim()}”` : `No encontramos nada con «${query.trim()}»`}</p>
                <p className="mt-1 text-[15px] text-muted">{EN ? "Try fewer words, or ask us directly." : "Prueba con menos palabras o pregúntanos directamente."}</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => setQuery("")} className="btn btn-secondary">{EN ? "See all questions" : "Ver todas las preguntas"}</button>
                  <Link href="/contact" className="btn btn-primary">{EN ? "Contact us" : "Escríbenos"}</Link>
                </div>
              </div>
            ) : (
              <div className="panel divide-y divide-line-soft overflow-hidden">
                {shown.map((f, i) => <Question key={`${f.q}-${searching ? query : ""}`} f={f} words={words} open={searching && i === 0 && shown.length < 4} />)}
              </div>
            )}

            <div className="panel mt-6 flex flex-col gap-5 p-5 sm:p-7 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-ink">{EN ? "Didn’t find what you were looking for?" : "¿No encontraste lo que buscabas?"}</h2>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">
                  {EN ? "If you already bought, message us in your order's chat: we have all its details there." : "Si ya compraste, escríbenos por el chat de tu pedido: ahí tenemos todos sus datos."}
                </p>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <Link href="/mi-pedido" className="btn btn-secondary"><PackageSearch size={18} aria-hidden /> {EN ? "Track my order" : "Mi pedido"}</Link>
                <Link href="/contact" className="btn btn-primary"><MessageCircle size={18} aria-hidden /> {EN ? "Contact us" : "Contáctanos"}</Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

function Question({ f, words, open }: { f: Faq; words: string[]; open: boolean }) {
  const bit = words.length && !open ? snippet(f, words) : "";
  return (
    <details open={open} className="group">
      <summary className="flex min-h-16 cursor-pointer list-none items-start gap-3.5 px-4 py-4 hover:bg-card-hover focus-visible:outline-offset-[-3px] sm:px-6 [&::-webkit-details-marker]:hidden">
        <f.Icon size={21} className="mt-0.5 flex-shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-snug text-ink"><Mark text={f.q} words={words} /></span>
          {bit && <span className="mt-1 block text-sm leading-relaxed text-muted group-open:hidden"><Mark text={bit} words={words} /></span>}
        </span>
        <ChevronDown size={20} className="mt-0.5 flex-shrink-0 text-subtle transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="max-w-[78ch] space-y-3.5 px-4 pb-6 pl-[51px] pr-5 text-[15px] leading-[1.7] text-muted sm:pl-[59px]">
        <Answer text={f.a} words={words} />
      </div>
    </details>
  );
}

/** La respuesta en párrafos, listas («• ») y pasos («1. »). */
function Answer({ text, words }: { text: string; words: string[] }) {
  const blocks: { kind: "p" | "ul" | "ol"; lines: string[] }[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    const kind = line.startsWith("• ") ? "ul" : /^\d+\. /.test(line) ? "ol" : "p";
    const last = blocks.at(-1);
    const clean = kind === "p" ? line : line.replace(/^(• |\d+\. )/, "");
    if (last && kind !== "p" && last.kind === kind) last.lines.push(clean); else blocks.push({ kind, lines: [clean] });
  }
  return blocks.map((b, i) => {
    if (b.kind === "p") return <p key={i}><Rich text={b.lines[0]} words={words} /></p>;
    const List = b.kind;
    return (
      <List key={i} className={`space-y-2 pl-5 marker:font-semibold marker:text-primary ${b.kind === "ol" ? "list-decimal" : "list-disc"}`}>
        {b.lines.map((l) => {
          // «Perú: Yape, Plin» → la etiqueta en negrita (los dos puntos de «Honkai: Star Rail» no cuentan).
          const label = /^.{2,90}?(?<!Honkai):(?= )/.exec(l)?.[0] ?? "";
          return <li key={l} className="pl-1">{label && <strong className="text-ink"><Mark text={label} words={words} /></strong>}<Rich text={l.slice(label.length)} words={words} /></li>;
        })}
      </List>
    );
  });
}

// Lo que se nombra en una respuesta lleva a su página.
const LINKS: [RegExp, string][] = [
  [/«Mi pedido»|“Track my order”/, "/mi-pedido"],
  [/Política de Reembolsos|Refund Policy/, "/refunds"],
  [/Libro de Reclamaciones/, "/libro-de-reclamaciones"],
];
function Rich({ text, words }: { text: string; words: string[] }) {
  const parts = text.split(/(«Mi pedido»|“Track my order”|Política de Reembolsos|Refund Policy|Libro de Reclamaciones)/);
  return parts.map((p, i) => {
    const link = i % 2 ? LINKS.find(([re]) => re.test(p)) : undefined;
    return link ? <Link key={i} href={link[1]} className="font-semibold text-primary underline underline-offset-2">{p}</Link> : <Fragment key={i}><Mark text={p} words={words} /></Fragment>;
  });
}

/** Resalta las palabras buscadas aunque se escriban sin tilde. */
function Mark({ text, words }: { text: string; words: string[] }): ReactNode {
  const plain = flat(text);
  if (!words.length || plain.length !== text.length) return text;
  const out: ReactNode[] = [];
  const re = new RegExp(words.map((w) => w.replace(/[^a-z0-9ñ]/g, "")).join("|"), "g");
  let at = 0;
  for (const m of plain.matchAll(re)) {
    out.push(text.slice(at, m.index), <mark key={m.index} className="rounded-sm bg-primary-soft px-0.5 text-primary">{text.slice(m.index, m.index + m[0].length)}</mark>);
    at = m.index + m[0].length;
  }
  return [...out, text.slice(at)];
}
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** El trozo de la respuesta donde aparece lo buscado (si está en la respuesta). */
function snippet(f: Faq, words: string[]) {
  const text = f.a.replace(/\n+/g, " ").replace(/• /g, "");
  const plain = flat(text);
  if (plain.length !== text.length) return "";
  const hits = words.map((w) => plain.indexOf(w)).filter((i) => i >= 0);
  if (!hits.length) return "";
  const from = Math.max(0, Math.min(...hits) - 45);
  const start = from ? text.indexOf(" ", from) + 1 : 0;
  const cut = text.slice(start, start + 150);
  return `${start ? "…" : ""}${cut.slice(0, cut.lastIndexOf(" "))}…`;
}
