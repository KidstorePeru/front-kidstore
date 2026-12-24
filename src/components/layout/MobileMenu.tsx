"use client";
// Menú y buscador del celular y la tableta: cada uno ocupa la pantalla y un paso del historial («atrás» los cierra), por eso
// sus enlaces reemplazan ese paso en vez de sumar otro.
import { useCallback, useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ArrowRight, ChevronRight, CircleHelp, Heart, LayoutGrid, LogOut, MessageCircle, MessagesSquare, PackageSearch, ShoppingBag, Star, UserPlus } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { coverCrop } from "@/components/ui/GameCard";
import SearchBar from "@/components/ui/SearchBar";
import { ThemeSelect } from "@/components/ui/ThemeToggle";
import { LangCurrency, UserAvatar } from "@/components/layout/HeaderParts";
import { useAuthModal } from "@/components/auth/AuthModal";
import { useAuth } from "@/context/AuthContext";
import { useWishlist } from "@/context/WishlistContext";
import { usePreferences } from "@/context/PreferencesContext";
import { whatsappLink } from "@/config/site";
import { useUnreadMessages } from "@/lib/unread";
import type { Game } from "@/types";

/**
 * Salir de una ventana hacia otra página. Si el enlace es de la misma página (solo cambian los parámetros), primero se cierra
 * la ventana y luego se navega; devuelve true cuando ya se encargó él.
 */
function useLeave(open: boolean, onClose: () => void) {
  const router = useRouter();
  const pathname = usePathname();
  const shown = useRef(pathname);
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (open) onClose();
  }, [pathname, open, onClose]);
  return useCallback((href: string) => {
    if (href.split(/[?#]/)[0] !== pathname) return false;
    onClose();
    window.setTimeout(() => router.push(href), 140); // deja que la ventana devuelva su paso del historial
    return true;
  }, [pathname, onClose, router]);
}

export function MobileSearch({ open, onClose, games }: { open: boolean; onClose: () => void; games: Game[] }) {
  const EN = usePreferences().lang === "EN";
  const input = useRef<HTMLInputElement>(null);
  const leave = useLeave(open, onClose);
  return (
    <Dialog open={open} onClose={onClose} variant="sheet" closeOnBack initialFocus={input} bodyClassName="p-4"
      title={EN ? "Search" : "Buscar"} closeLabel={EN ? "Close" : "Cerrar"}>
      <SearchBar variant="page" replace onGo={leave} inputRef={input} />
      <h3 className="mb-3 mt-6 text-[15px] font-semibold text-ink">{EN ? "Popular games" : "Juegos populares"}</h3>
      <GameShortcuts games={games} onPick={leave} />
    </Dialog>
  );
}

function GameShortcuts({ games, onPick }: { games: Game[]; onPick: (href: string) => boolean }) {
  return (
    <ul className="grid grid-cols-4 gap-x-2.5 gap-y-3">
      {games.slice(0, 8).map((g) => (
        <li key={g.slug}>
          <Link href={`/games/${g.slug}`} replace onClick={(e) => { if (onPick(`/games/${g.slug}`)) e.preventDefault(); }} className="block rounded-xl text-center active:scale-95">
            <Image src={g.image} alt="" width={88} height={88} className={`aspect-square w-full rounded-xl object-cover ${coverCrop(g)}`} />
            <span className="mt-1 block text-xs font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{g.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function MobileMenu({ open, onClose, games }: { open: boolean; onClose: () => void; games: Game[] }) {
  const EN = usePreferences().lang === "EN";
  const { user, logout } = useAuth();
  const { openModal } = useAuthModal();
  const { items: wish } = useWishlist();
  const unreadCount = useUnreadMessages();
  const unread = user ? unreadCount : 0;
  const leave = useLeave(open, onClose);
  const go = (href: string) => (e: MouseEvent) => { if (leave(href)) e.preventDefault(); };
  const auth = (mode: "login" | "register") => { onClose(); window.setTimeout(() => openModal(mode), 160); };

  const row = (href: string, icon: ReactNode, text: string, extra?: ReactNode) => (
    <li>
      <Link href={href} replace onClick={go(href)} className="flex min-h-[52px] items-center gap-3.5 px-4 text-[15px] font-semibold text-ink active:bg-card-hover">
        <span className="text-primary" aria-hidden>{icon}</span>
        <span className="flex-1">{text}</span>
        {extra}
        <ChevronRight size={17} className="text-subtle" aria-hidden />
      </Link>
    </li>
  );
  const listClass = "divide-y divide-line-soft overflow-hidden rounded-2xl border border-line bg-card";
  const titleClass = "mb-2.5 mt-6 text-[15px] font-semibold text-ink";

  return (
    <Dialog open={open} onClose={onClose} variant="sheet" width={480} closeOnBack bodyClassName="px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      title={EN ? "Menu" : "Menú"} closeLabel={EN ? "Close menu" : "Cerrar menú"}>
      {user ? (
        <Link href="/profile" replace onClick={go("/profile")} className="mb-3 flex items-center gap-3 rounded-2xl bg-primary-soft p-3.5">
          <UserAvatar user={user} size={44} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-bold text-ink">{user.fullName || user.username}</span>
            <span className="block text-[13px] font-semibold text-primary">{EN ? "My account" : "Mi cuenta"}</span>
          </span>
          <ChevronRight size={18} className="text-primary" aria-hidden />
        </Link>
      ) : (
        <div className="mb-3 grid grid-cols-2 gap-2.5">
          <button type="button" onClick={() => auth("login")} className="btn btn-primary">{EN ? "Sign in" : "Ingresar"}</button>
          <button type="button" onClick={() => auth("register")} className="btn btn-secondary"><UserPlus size={17} aria-hidden /> {EN ? "Sign up" : "Crear cuenta"}</button>
        </div>
      )}

      <ul className={listClass}>
        {user
          ? row("/profile?tab=pedidos", <ShoppingBag size={20} />, EN ? "My orders" : "Mis pedidos",
              unread > 0 && <span className="pill bg-primary text-on-primary">{unread} {EN ? "new" : unread === 1 ? "nuevo" : "nuevos"}</span>)
          : row("/mi-pedido", <PackageSearch size={20} />, EN ? "Track my order" : "Seguir mi pedido")}
        {row("/wishlist", <Heart size={20} />, EN ? "Wishlist" : "Lista de deseos",
          wish.length > 0 && <span className="text-sm font-bold text-muted">{wish.length}</span>)}
      </ul>

      <div className="mb-2.5 mt-6 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold text-ink">{EN ? "Games" : "Juegos"}</h3>
        <Link href="/games" replace onClick={go("/games")} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary">
          <LayoutGrid size={16} aria-hidden /> {EN ? "All games" : "Todos los juegos"} <ArrowRight size={15} aria-hidden />
        </Link>
      </div>
      <GameShortcuts games={games} onPick={leave} />

      <h3 className={titleClass}>{EN ? "Preferences" : "Preferencias"}</h3>
      <div className="grid gap-4 rounded-2xl border border-line bg-card p-4">
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-muted">{EN ? "Theme" : "Tema"}</p>
          <ThemeSelect EN={EN} />
        </div>
        <LangCurrency />
      </div>

      <h3 className={titleClass}>{EN ? "Help" : "Ayuda"}</h3>
      <ul className={listClass}>
        {row("/faq", <CircleHelp size={20} />, EN ? "Common questions" : "Preguntas frecuentes")}
        {row("/resenas", <Star size={20} />, EN ? "Customer reviews" : "Reseñas de clientes")}
        {row("/contact", <MessagesSquare size={20} />, EN ? "Contact us" : "Contacto")}
        <li>
          <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="flex min-h-[52px] items-center gap-3.5 px-4 text-[15px] font-semibold text-ink active:bg-card-hover">
            <MessageCircle size={20} className="text-ok" aria-hidden /> <span className="flex-1">{EN ? "Message us on WhatsApp" : "Escríbenos por WhatsApp"}</span>
          </a>
        </li>
      </ul>

      {user && (
        <button type="button" onClick={async () => { await logout(); onClose(); }} className="btn btn-danger-soft mt-6 w-full">
          <LogOut size={18} aria-hidden /> {EN ? "Sign out" : "Cerrar sesión"}
        </button>
      )}
    </Dialog>
  );
}
