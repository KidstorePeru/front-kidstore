"use client";
// Buscador de la tienda: sugiere juegos y productos al escribir. Enter (o la lupa) lleva directo si solo hay un resultado
// posible, o a /games con lo escrito si hay varios.
import { Fragment, useDeferredValue, useEffect, useId, useMemo, useRef, useState, useTransition, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, MessageCircle, Search, SearchX, X } from "lucide-react";
import { coverCrop } from "@/components/ui/GameCard";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useFortniteClock } from "@/hooks/useFortniteClock";
import { games } from "@/data";
import { gameKey } from "@/config/visibility";
import { whatsappLink } from "@/config/site";
import { groupPath } from "@/lib/seo";
import { MAX_QUERY, nameMatches, searchStore } from "@/lib/search";
import { discountOf, gamePrices, productHref, productShown, storeProducts } from "@/lib/storeProducts";

interface Props {
  /** "bar": cabecera; "hero": grande, en la portada; "page": dentro de una ventana, con los resultados debajo. */
  variant?: "bar" | "hero" | "page";
  /** Al ir a un resultado (la ventana del celular se cierra sola). */
  onGo?: (href: string) => void;
  /** Reemplaza la página en el historial (dentro de una ventana que ya ocupa un paso). */
  replace?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const MAX_GAMES = 4, MAX_PRODUCTS = 6;
/** Sitio que necesitan los resultados debajo del buscador de la portada. */
const ROOM = 400;

export default function SearchBar({ variant = "bar", onGo, replace = false, inputRef }: Props) {
  const { formatPrice, lang } = usePreferences();
  const EN = lang === "EN";
  const { isVisible } = useVisibility();
  const clock = useFortniteClock();
  const router = useRouter();
  const listId = useId();
  const box = useRef<HTMLFormElement>(null);
  const ownInput = useRef<HTMLInputElement>(null);
  const input = inputRef ?? ownInput;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [going, startGoing] = useTransition(); // hasta que llega la página elegida
  const inline = variant === "page";
  const hero = variant === "hero";

  useEffect(() => {
    if (inline) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [inline]);

  const text = useDeferredValue(query.trim());
  const { foundGames, foundProducts, meant } = useMemo(() => {
    if (!text) return { foundGames: [], foundProducts: [], meant: text };
    const found = searchStore(text, games.filter((g) => isVisible(gameKey(g.slug))), storeProducts(clock).filter((p) => productShown(p, isVisible)));
    return { foundGames: found.games, foundProducts: found.products, meant: found.fixed ?? text };
  }, [text, isVisible, clock]);

  const nothing = !foundGames.length && !foundProducts.length;
  const allHref = `/games?q=${encodeURIComponent(query.trim())}`;
  const more = foundGames.length > MAX_GAMES || foundProducts.length > MAX_PRODUCTS;
  const topGames = foundGames.slice(0, MAX_GAMES), topProducts = foundProducts.slice(0, MAX_PRODUCTS);
  // «pase» o «diamantes» están en varios juegos: primero los productos, que es lo que se busca.
  const productsFirst = topGames.length > 1 && topProducts.length > 0 && !topGames.some((g) => nameMatches(g, meant));
  const gameHrefs = topGames.map((g) => `/games/${g.slug}`), productHrefs = topProducts.map(productHref);
  const options = [...(productsFirst ? [...productHrefs, ...gameHrefs] : [...gameHrefs, ...productHrefs]), ...(more ? [allHref] : [])];
  const show = text.length > 0 && (inline || open);
  const optionId = (i: number) => `${listId}-${i}`;

  function leave(href: string) {
    setOpen(false);
    setActive(-1);
    onGo?.(href);
    if (!inline) setQuery("");
  }
  function go(href: string) {
    leave(href);
    startGoing(() => { if (replace) router.replace(href); else router.push(href); });
  }
  // La lista se cierra al elegir: la espera se ve en el botón del buscador.
  const onPick = (href: string) => (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // en otra pestaña o ventana
    e.preventDefault();
    go(href);
  };

  /** Un solo destino posible: ese producto, su pestaña o su juego. Con varios, la lista completa. */
  function target(): string | null {
    if (nothing) return null;
    if (foundProducts.length === 1 && foundGames.length <= 1) return productHref(foundProducts[0]);
    const slugs = new Set([...foundGames.map((g) => g.slug), ...foundProducts.map((p) => p.game)]);
    if (slugs.size > 1) return allHref;
    const tabs = new Set(foundProducts.map((p) => p.tab));
    const [slug] = slugs;
    return tabs.size === 1 ? groupPath(slug, [...tabs][0]) : `/games/${slug}`;
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) { input.current?.focus(); return; }
    if (active >= 0 && options[active]) { go(options[active]); return; }
    const href = target();
    if (href) go(href); else setOpen(true);
  }

  /** Sube el buscador de la portada para que quepan los resultados: en el celular, hasta arriba (el teclado tapa la mitad). */
  function makeRoom() {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    window.setTimeout(() => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const move = touch ? r.top - 78 : Math.min(ROOM - (window.innerHeight - r.bottom), r.top - 124);
      if (move > 8) window.scrollBy({ top: move, behavior: "smooth" });
    }, touch ? 250 : 0);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape" && open && !inline) { e.stopPropagation(); setOpen(false); setActive(-1); return; }
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || !show || !options.length) return;
    e.preventDefault();
    const next = active + (e.key === "ArrowDown" ? 1 : -1);
    const i = next < 0 ? options.length - 1 : next % options.length;
    setActive(i);
    document.getElementById(optionId(i))?.scrollIntoView({ block: "nearest" });
  }

  const label = EN ? "Search a game or top-up" : "Busca un juego o recarga";
  const option = (n: number, href: string, extra = "") => ({
    id: optionId(n), role: "option", "aria-selected": active === n, tabIndex: inline ? 0 : -1, href, replace, onClick: onPick(href),
    className: `flex min-h-14 items-center gap-3 px-4 py-2 transition-colors hover:bg-card-hover ${active === n ? "bg-card-hover" : ""}${extra}`,
  });

  const gameRows = (
    <Fragment key="games">
      {topGames.map((g, n) => (
        <Link key={g.slug} {...option((productsFirst ? topProducts.length : 0) + n, `/games/${g.slug}`)}>
          <Image src={g.image} alt="" width={44} height={44} className={`h-11 w-11 flex-shrink-0 rounded-xl object-cover ${coverCrop(g)}`} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-bold text-ink">{g.name}</span>
            <span className="block text-[13px] text-muted">{EN ? "From" : "Desde"} {formatPrice(gamePrices(g, isVisible).from, g.slug === "tiktok")}</span>
          </span>
          <ArrowRight size={16} className="flex-shrink-0 text-subtle" aria-hidden />
        </Link>
      ))}
    </Fragment>
  );
  const productRows = (
    <Fragment key="products">
      {topProducts.map((p, n) => {
        const off = discountOf(p);
        return (
          <Link key={`${p.game}/${p.slug}`} {...option((productsFirst ? 0 : topGames.length) + n, productHref(p))}>
            <span className="stage flex h-11 w-11 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl">
              <Image src={p.img} alt="" width={40} height={40} className="h-10 w-10 object-contain" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{EN ? p.nameEN : p.name}</span>
              <span className="block truncate text-[13px] text-muted">{[games.find((g) => g.slug === p.game)?.name, EN ? p.kindEN : p.kind].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="flex-shrink-0 text-right">
              <span className="block text-sm font-bold text-ink">{formatPrice(p.price, p.game === "tiktok")}</span>
              {off >= 5 && <span className="block text-xs font-bold text-ok">−{off} %</span>}
            </span>
          </Link>
        );
      })}
    </Fragment>
  );

  return (
    <form ref={box} role="search" onSubmit={onSubmit} className={`relative w-full ${hero ? "max-w-[620px]" : inline ? "" : "max-w-[560px]"}`}>
      <div className="relative">
        <Search size={hero ? 21 : 18} aria-hidden className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-subtle ${hero ? "left-4 sm:left-5" : "left-3.5"}`} />
        <input
          ref={input}
          type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
          role="combobox" aria-expanded={show && !nothing} aria-controls={show && !nothing ? listId : undefined} aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? optionId(active) : undefined}
          aria-label={label}
          placeholder={hero ? (EN ? "What do you need?" : "¿Qué quieres recargar?") : `${label}…`}
          value={query} maxLength={MAX_QUERY}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => { setOpen(true); if (hero) makeRoom(); }}
          onKeyDown={onKeyDown}
          className={`field text-ellipsis [&::-webkit-search-cancel-button]:hidden ${hero ? "min-h-14 rounded-2xl pl-11 text-base sm:pl-13" : "min-h-11 bg-page pl-10"} ${
            // El sitio de la X, solo cuando está: en un celular de 360 px cortaba el texto guía.
            query ? (hero ? "pr-28" : "pr-24") : (hero ? "pr-16" : "pr-12")}`}
        />
        {query && (
          <button type="button" onClick={() => { setQuery(""); setActive(-1); input.current?.focus(); }} aria-label={EN ? "Clear" : "Borrar"}
            className={`absolute top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink ${hero ? "right-[58px]" : "right-[46px]"}`}>
            <X size={18} aria-hidden />
          </button>
        )}
        <button type="submit" aria-label={EN ? "Search" : "Buscar"}
          className={`btn btn-primary absolute top-1/2 -translate-y-1/2 p-0 ${hero ? "right-1.5 min-h-11 w-12 rounded-xl" : "right-1 min-h-9 w-10 rounded-lg"}`}>
          {going ? <Loader2 size={hero ? 20 : 17} className="animate-spin" aria-hidden /> : hero ? <ArrowRight size={20} aria-hidden /> : <Search size={17} aria-hidden />}
        </button>
        {going && <span role="status" className="sr-only">{EN ? "Opening…" : "Abriendo…"}</span>}
      </div>

      <div hidden={!show}
        className={inline ? "-mx-4 mt-3" : "absolute left-0 right-0 top-full z-50 mt-2 max-h-[min(62dvh,440px)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface py-1.5 shadow-float"}>
        {show && nothing && (
          <div className="flex flex-col items-center gap-2 px-5 py-7 text-center">
            <SearchX size={26} className="text-subtle" aria-hidden />
            <p className="w-full text-[15px] font-bold text-ink [overflow-wrap:anywhere]" role="status">{EN ? `Nothing found for “${text}”` : `No encontramos «${text}»`}</p>
            <p className="text-sm text-muted">{EN ? "Try the game or currency name, or ask us." : "Prueba con el nombre del juego o de la moneda, o pregúntanos."}</p>
            <a href={whatsappLink(EN ? `Hi, I'm looking for: ${text}` : `Hola, busco: ${text}`)} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm mt-1 min-h-11">
              <MessageCircle size={16} aria-hidden /> {EN ? "Message us" : "Escríbenos"}
            </a>
          </div>
        )}
        {show && !nothing && (
          <div id={listId} role="listbox" aria-label={EN ? "Results" : "Resultados"}>
            {productsFirst ? [productRows, gameRows] : [gameRows, productRows]}
            {more && (
              <Link {...option(topGames.length + topProducts.length, allHref, " justify-center text-sm font-bold text-primary")}>
                {EN ? "See all results" : "Ver todos los resultados"} <ArrowRight size={15} aria-hidden />
              </Link>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
