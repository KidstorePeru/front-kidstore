"use client";
// Cabecera de la web. Computadora (lg): logo, buscador, tema, idioma y moneda, cuenta, deseos y carrito; debajo, los juegos y
// «Seguir mi pedido». Celular y tableta: logo, buscar, pedidos, carrito y menú.
// Mide 66 px (107 en computadora): otras páginas fijan sus barras justo debajo con ese número.
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, CircleHelp, Globe, Heart, LayoutGrid, LogOut, Menu, PackageSearch, Search, ShoppingBag, ShoppingCart, User as UserIcon } from "lucide-react";
import { games } from "@/data";
import { gameKey } from "@/config/visibility";
import { coverCrop } from "@/components/ui/GameCard";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { useAuth } from "@/context/AuthContext";
import { useAuthModal } from "@/components/auth/AuthModal";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { useUnreadMessages } from "@/lib/unread";
import { LinkIcon } from "@/components/ui/LinkPending";
import SearchBar from "@/components/ui/SearchBar";
import CartDrawer from "@/components/ui/CartDrawer";
import { ThemeButton } from "@/components/ui/ThemeToggle";
import { CountBadge, HeaderMenu, LangCurrency, UnreadDot, UserAvatar } from "@/components/layout/HeaderParts";
import MobileMenu, { MobileSearch } from "@/components/layout/MobileMenu";

const ICON = "relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:bg-card-hover hover:text-ink";
const MENU_ROW = "flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-semibold transition-colors hover:bg-card-hover";

/** El buscador de la cabecera no se muestra mientras el grande de la portada está a la vista. */
function useHeroSearch(home: boolean): boolean {
  const [seen, setSeen] = useState(true);
  useEffect(() => {
    const el = home ? document.getElementById("hero-search") : null;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "-107px 0px 0px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [home]);
  return home && seen;
}

function skipToMain(e: MouseEvent) {
  const main = document.querySelector("main");
  if (!main) return;
  e.preventDefault();
  main.tabIndex = -1;
  // Sin desplazar: al enfocarlo, el navegador lo pega arriba y la cabecera fija taparía sus primeros enlaces.
  main.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: "instant" });
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const pathname = usePathname();
  const { totalItems: cartCount } = useCart();
  const { items: wish } = useWishlist();
  const { lang, currency } = usePreferences();
  const { isVisible } = useVisibility();
  const { user, logout } = useAuth();
  const { openModal } = useAuthModal();
  const unreadCount = useUnreadMessages();
  const unread = user ? unreadCount : 0;
  const heroSearch = useHeroSearch(pathname === "/");
  const EN = lang === "EN";
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const top = games.filter((g) => isVisible(gameKey(g.slug))).slice(0, 8);
  const orders = user
    ? { href: "/profile?tab=pedidos", text: EN ? "My orders" : "Mis pedidos" }
    : { href: "/mi-pedido", text: EN ? "Track my order" : "Seguir mi pedido" };
  const unreadText = unread > 0 ? (EN ? ` (${unread} unread)` : ` (${unread} sin leer)`) : "";
  const cartLabel = EN ? `Cart: ${cartCount} ${cartCount === 1 ? "item" : "items"}` : `Carrito: ${cartCount} ${cartCount === 1 ? "producto" : "productos"}`;
  const wishLabel = (EN ? "Wishlist" : "Lista de deseos") + (wish.length ? `: ${wish.length}` : "");

  /** Pestaña de la segunda fila: la línea de abajo marca dónde estás. */
  const tab = (on: boolean) =>
    `relative flex h-10 items-center gap-2 whitespace-nowrap px-2.5 text-[13px] transition-colors after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full xl:px-3 ${
      on ? "font-bold text-ink after:bg-primary" : "font-semibold text-muted hover:text-ink"}`;

  return (
    <>
      <header className="season-header sticky top-0 z-50 w-full border-b border-line bg-surface" data-menu-open={menuOpen || searchOpen}>
        <a href="#contenido" onClick={skipToMain}
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-on-primary">
          {EN ? "Skip to content" : "Saltar al contenido"}
        </a>

        <div className="mx-auto flex h-[65px] max-w-[1400px] items-center gap-3 pl-4 pr-2 md:gap-5 lg:gap-6 lg:px-6">
          <Link href="/" aria-label={EN ? "KidStore, home" : "KidStore, inicio"} className="season-logo flex flex-shrink-0 items-center">
            <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={161} height={42} className="h-9 w-auto object-contain lg:h-[42px]" priority />
          </Link>

          <div className={`hidden min-w-0 flex-1 justify-center transition-opacity duration-200 md:flex ${heroSearch ? "invisible opacity-0" : ""}`}>
            <SearchBar />
          </div>

          <div className="ml-auto flex flex-shrink-0 items-center md:ml-0 lg:gap-1">
            {/* Computadora */}
            <div className="hidden items-center gap-1 lg:flex">
              <ThemeButton EN={EN} className={ICON} />
              <HeaderMenu label={EN ? "Language and currency" : "Idioma y moneda"} width={290}
                buttonClass="flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold text-muted transition-colors hover:bg-card-hover hover:text-ink"
                button={<><Globe size={18} aria-hidden /> {lang} · {currency === "PEN" ? "S/" : "$"} <ChevronDown size={14} aria-hidden /></>}>
                {() => <div className="grid gap-4 p-4"><LangCurrency /></div>}
              </HeaderMenu>
              {user ? (
                <HeaderMenu label={(EN ? "My account" : "Mi cuenta") + unreadText} width={264}
                  buttonClass="relative flex h-11 items-center gap-2 rounded-xl px-2 text-[13px] font-bold text-ink transition-colors hover:bg-card-hover"
                  button={<>
                    <UserAvatar user={user} size={30} />
                    {user.username && <span className="hidden max-w-[110px] truncate xl:block">{user.username}</span>}
                    <ChevronDown size={14} className="text-muted" aria-hidden />
                    <UnreadDot n={unread} className="left-7 top-1" />
                  </>}>
                  {(close) => (
                    <>
                      <div className="flex items-center gap-3 border-b border-line p-4">
                        <UserAvatar user={user} size={40} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{user.fullName || user.username}</p>
                          <p className="truncate text-[13px] text-muted">{user.email}</p>
                        </div>
                      </div>
                      <div className="py-1.5 text-ink">
                        <Link href="/profile" onClick={close} className={MENU_ROW}><UserIcon size={18} className="text-muted" aria-hidden /> {EN ? "My account" : "Mi cuenta"}</Link>
                        <Link href="/profile?tab=pedidos" onClick={close} className={MENU_ROW}>
                          <ShoppingBag size={18} className="text-muted" aria-hidden /> <span className="flex-1">{EN ? "My orders" : "Mis pedidos"}</span>
                          {unread > 0 && <span className="pill bg-primary text-on-primary">{unread} {EN ? "new" : unread === 1 ? "nuevo" : "nuevos"}</span>}
                        </Link>
                        <Link href="/wishlist" onClick={close} className={MENU_ROW}><Heart size={18} className="text-muted" aria-hidden /> {EN ? "Wishlist" : "Lista de deseos"}</Link>
                      </div>
                      <div className="border-t border-line py-1.5">
                        <button type="button" onClick={async () => { await logout(); close(); }} className={`${MENU_ROW} text-danger`}><LogOut size={18} aria-hidden /> {EN ? "Sign out" : "Cerrar sesión"}</button>
                      </div>
                    </>
                  )}
                </HeaderMenu>
              ) : (
                <button type="button" onClick={() => openModal("login")}
                  className="flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-ink transition-colors hover:bg-card-hover">
                  <UserIcon size={19} aria-hidden /> {EN ? "Sign in" : "Ingresar"}
                </button>
              )}
              <Link href="/wishlist" aria-label={wishLabel} className={ICON}><LinkIcon size={20}><Heart size={20} aria-hidden /></LinkIcon><CountBadge n={wish.length} /></Link>
            </div>

            {/* Celular y tableta */}
            <button type="button" onClick={() => setSearchOpen(true)} aria-label={EN ? "Search" : "Buscar"} className={`${ICON} md:hidden`}><Search size={21} aria-hidden /></button>
            <Link href={orders.href} aria-label={orders.text + unreadText} className={`${ICON} max-[339px]:hidden lg:hidden`}>
              <LinkIcon size={21}><PackageSearch size={21} aria-hidden /></LinkIcon><UnreadDot n={unread} />
            </Link>

            <button type="button" onClick={() => setCartOpen(true)} aria-label={cartLabel} className={ICON}><ShoppingCart size={21} aria-hidden /><CountBadge n={cartCount} /></button>
            <button type="button" onClick={() => setMenuOpen(true)} aria-label={EN ? "Open menu" : "Abrir menú"} aria-haspopup="dialog" aria-expanded={menuOpen} className={`${ICON} text-ink lg:hidden`}><Menu size={23} aria-hidden /></button>
          </div>
        </div>

        <nav aria-label={EN ? "Games" : "Juegos"} className="hidden border-t border-line-soft lg:block">
          <div className="mx-auto flex max-w-[1400px] items-center px-3.5 xl:px-3">
            <Link href="/games" aria-current={pathname === "/games" ? "page" : undefined} className={tab(pathname === "/games")}>
              <LinkIcon size={16}><LayoutGrid size={16} aria-hidden /></LinkIcon> {EN ? "All games" : "Todos los juegos"}
            </Link>
            <ul className="flex min-w-0 flex-1 items-center">
              {top.map((g, i) => {
                const on = pathname === `/games/${g.slug}` || pathname.startsWith(`/games/${g.slug}/`);
                return (
                  <li key={g.slug} className={i >= 7 ? "hidden 2xl:block" : i >= 5 ? "hidden xl:block" : ""}>
                    <Link href={`/games/${g.slug}`} aria-current={on ? "page" : undefined} className={tab(on)}>
                      <LinkIcon size={20} className="text-primary"><Image src={g.image} alt="" width={20} height={20} className={`h-5 w-5 rounded-md object-cover ${coverCrop(g)}`} /></LinkIcon> {g.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link href="/faq" aria-current={pathname === "/faq" ? "page" : undefined} className={`${tab(pathname === "/faq")} max-xl:hidden`}><LinkIcon size={16}><CircleHelp size={16} aria-hidden /></LinkIcon> {EN ? "Help" : "Ayuda"}</Link>
            <Link href={orders.href} className={tab(pathname === "/mi-pedido")} aria-current={pathname === "/mi-pedido" ? "page" : undefined}>
              <LinkIcon size={16}><PackageSearch size={16} aria-hidden /></LinkIcon> {orders.text}
              {unread > 0 && <span className="pill bg-primary py-0.5 text-on-primary">{unread}<span className="sr-only">{EN ? "unread" : "sin leer"}</span></span>}
            </Link>
          </div>
        </nav>
      </header>

      <MobileMenu open={menuOpen} onClose={closeMenu} games={top} />
      <MobileSearch open={searchOpen} onClose={closeSearch} games={top} />
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
}
