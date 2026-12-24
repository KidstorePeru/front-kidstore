"use client";
// Armazón de las páginas legales: cabecera con la fecha, índice (fijo a un lado en computadora, desplegable en el celular) y
// el texto a un ancho cómodo de leer. El texto de cada página vive en su page.tsx.
import { Children, cloneElement, isValidElement, useEffect, useState, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, List, type LucideIcon } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { SeasonSky } from "@/seasons/decor";
import { tone, type Tone } from "@/lib/tones";

interface SectionProps { id?: string; icon?: ReactNode; color?: Tone; title: string; children: ReactNode }

export default function LegalPage({ EN, title, lead, updated, related, children }: {
  EN: boolean; title: string; lead?: string; updated: string;
  /** Enlaces del final («Ver también»). */
  related: { title: string; links: { href: string; label: string }[]; contact: string };
  children: ReactNode;
}) {
  // Lo que no es una sección (la introducción o un aviso) va arriba del todo.
  const nodes = Children.toArray(children);
  const isSection = (n: ReactNode): n is ReactElement<SectionProps> => isValidElement(n) && n.type === Section;
  const sections = nodes.filter(isSection).map((n, i) => cloneElement(n, { id: n.props.id ?? `seccion-${i + 1}` }));
  const index = sections.map((s) => ({ id: s.props.id!, title: s.props.title }));
  const current = useCurrentSection(index.map((s) => s.id).join(" "));
  const label = EN ? "On this page" : "En esta página";

  const list = (onPick?: () => void) => (
    <ol className="space-y-0.5">
      {index.map((s) => (
        <li key={s.id}>
          <a href={`#${s.id}`} onClick={onPick} aria-current={current === s.id ? "location" : undefined}
            className={`flex min-h-11 items-center rounded-lg border-l-[3px] px-3 py-1.5 text-sm leading-snug transition-colors lg:min-h-9 ${current === s.id ? "border-primary bg-primary-soft font-semibold text-primary" : "border-transparent text-muted hover:bg-card-hover hover:text-ink"}`}>
            {s.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <Navbar />
      <main className="min-h-dvh bg-page">
        <div className="season-band relative overflow-hidden text-white" style={{ background: "var(--brand-panel)" }}>
          <SeasonSky variant="band" />
          <div className="relative z-10 mx-auto max-w-[1140px] px-4 py-9 sm:py-12 lg:px-8">
            <h1 className="season-title font-readex text-[28px] font-bold leading-tight sm:text-4xl">{title}</h1>
            {lead && <p className="mt-2 text-base text-white/90">{lead}</p>}
            <p className="mt-2 text-sm text-white/85">{updated}</p>
          </div>
        </div>

        <div className="mx-auto max-w-[1140px] px-4 py-6 sm:py-8 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-8 lg:py-10">
          <nav aria-label={label} className="sticky top-32 hidden max-h-[calc(100dvh-9rem)] overflow-y-auto lg:block">
            <p className="mb-2 px-3 text-[13px] font-semibold text-subtle">{label}</p>
            {list()}
          </nav>
          <MobileIndex label={label}>{list}</MobileIndex>

          <div className="min-w-0">
            <article className="panel px-5 py-7 sm:px-10 sm:py-10 [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_strong]:text-ink">
              <div className="max-w-[70ch] space-y-4 text-base leading-[1.75] text-muted">{nodes.filter((n) => !isSection(n))}</div>
              {sections}
            </article>
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <p className="mr-1 text-sm text-muted">{related.title}</p>
              {related.links.map((l) => <Link key={l.href} href={l.href} className="btn btn-secondary px-4 text-sm">{l.label}</Link>)}
              <Link href="/contact" className="btn btn-soft px-4 text-sm">{related.contact} <ArrowRight size={16} aria-hidden /></Link>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

function MobileIndex({ label, children }: { label: string; children: (onPick: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <nav aria-label={label} className="panel mb-4 lg:hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-12 w-full items-center gap-2.5 px-4 text-[15px] font-semibold text-ink">
        <List size={18} className="text-primary" aria-hidden /> {label}
        <ChevronDown size={18} className={`ml-auto text-subtle transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="border-t border-line-soft p-2">{children(() => setOpen(false))}</div>}
    </nav>
  );
}

/** La sección que se está leyendo: la última cuyo título ya pasó por arriba. */
function useCurrentSection(ids: string) {
  const [current, setCurrent] = useState("");
  useEffect(() => {
    const list = ids.split(" ");
    let frame = 0;
    const look = () => {
      frame = 0;
      const past = list.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 220);
      setCurrent(past.at(-1) ?? "");
    };
    const onScroll = () => { frame ||= requestAnimationFrame(look); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", onScroll); };
  }, [ids]);
  return current;
}

export function Section({ id, icon, color = "primary", title, children }: SectionProps) {
  return (
    <section id={id} className="mt-9 max-w-[70ch] scroll-mt-32 border-t border-line-soft pt-9 lg:scroll-mt-40">
      <h2 className="mb-4 flex items-center gap-3 text-xl font-bold leading-snug text-ink">
        {icon && <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={tone(color)} aria-hidden>{icon}</span>}
        {title}
      </h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function P({ children }: { children: ReactNode }) {
  return <p className="text-base leading-[1.75] text-muted">{children}</p>;
}

export function Bullets({ items, numbered }: { items: ReactNode[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className={`space-y-3 pl-5 text-base leading-[1.7] text-muted marker:font-semibold marker:text-primary ${numbered ? "list-decimal" : "list-disc"}`}>
      {items.map((item, i) => <li key={i} className="pl-1.5">{item}</li>)}
    </List>
  );
}

/** Casos con su explicación (o solo el caso), con un icono delante. */
export function Cases({ items, Icon, color }: { items: { label?: string; desc: string }[]; Icon?: LucideIcon; color?: Tone }) {
  return (
    <ul className="space-y-3.5">
      {items.map((it) => (
        <li key={it.desc} className="flex items-start gap-3 text-base leading-[1.7] text-muted">
          {Icon && <Icon size={19} className="mt-1 flex-shrink-0" style={{ color: `var(--${color})` }} aria-hidden />}
          <span className="min-w-0">{it.label && <strong className="block">{it.label}</strong>}{it.desc}</span>
        </li>
      ))}
    </ul>
  );
}

export function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((t) => <li key={t} className="rounded-lg bg-sunken px-3 py-1.5 text-sm font-semibold text-ink">{t}</li>)}
    </ul>
  );
}
