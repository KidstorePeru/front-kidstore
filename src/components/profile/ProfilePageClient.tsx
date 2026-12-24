"use client";
// Mi cuenta: pedidos, datos, seguridad y deseos. La pestaña vive en la dirección (?tab=pedidos), así los enlaces del menú y
// el botón «atrás» funcionan. Cada pestaña está en su archivo.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Heart, LogOut, PackageSearch, Shield, ShoppingBag, UserRound } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useAuthModal } from "@/components/auth/AuthModal";
import { useAuth, type User } from "@/context/AuthContext";
import { usePreferences } from "@/context/PreferencesContext";
import { useWishlist } from "@/context/WishlistContext";
import { SeasonSky } from "@/seasons/decor";
import DetailsTab from "./DetailsTab";
import OrdersTab from "./OrdersTab";
import SecurityTab from "./SecurityTab";
import WishlistTab from "./WishlistTab";
import { Avatar, Empty } from "./parts";
import { useMyOrders } from "./useMyOrders";

const TABS = [
  { id: "pedidos",   es: "Pedidos",   en: "Orders",   Icon: ShoppingBag },
  { id: "perfil",    es: "Datos",     en: "Details",  Icon: UserRound },
  { id: "seguridad", es: "Seguridad", en: "Security", Icon: Shield },
  { id: "wishlist",  es: "Deseos",    en: "Wishlist", Icon: Heart },
] as const;

export default function ProfilePageClient() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const signOut = () => { setLeaving(true); logout(); router.push("/"); };
  return (
    <>
      <Navbar />
      <main className="min-h-dvh bg-page">
        <div className="mx-auto max-w-[1240px] px-4 py-6 sm:py-8 lg:px-8">
          {loading ? <ProfileSkeleton /> : user ? <Account key={user.id} user={user} onSignOut={signOut} /> : <SignedOut ask={!leaving} />}
        </div>
      </main>
      <Footer />
    </>
  );
}

function Account({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const EN = usePreferences().lang === "EN";
  const param = useSearchParams().get("tab");
  const tab = TABS.some((t) => t.id === param) ? param : "perfil";
  const my = useMyOrders();
  const wishes = useWishlist().items.length;
  const nav = useRef<HTMLElement>(null);

  // En el celular las pestañas se deslizan: la elegida siempre queda a la vista.
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (nav.current && on) nav.current.scrollLeft = on.offsetLeft - (nav.current.clientWidth - on.clientWidth) / 2;
  }, [tab]);

  const count = { pedidos: my.orders?.length ?? 0, wishlist: wishes } as Record<string, number>;
  return (
    <>
      <header className="season-band panel flex items-center gap-4 p-4 sm:gap-5 sm:p-6">
        <SeasonSky variant="band" />
        <Avatar username={user.username} src={user.avatar} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-readex text-xl font-bold leading-tight text-ink sm:text-[26px]">{user.username}</h1>
          <p className="mt-1 truncate text-sm text-muted">{user.email}</p>
        </div>
        {/* Fondo macizo: en temporada las tarjetas son translúcidas y la luna se comía el texto. */}
        <button type="button" onClick={onSignOut} style={{ background: "linear-gradient(var(--card), var(--card)), var(--bg)" }} className="btn btn-secondary btn-icon sm:w-auto sm:px-4 sm:text-sm" aria-label={EN ? "Sign out" : "Cerrar sesión"}>
          <LogOut size={18} aria-hidden /> <span className="hidden sm:inline">{EN ? "Sign out" : "Cerrar sesión"}</span>
        </button>
      </header>

      <nav ref={nav} aria-label={EN ? "My account" : "Mi cuenta"}
        className="relative -mx-4 mt-4 flex gap-1 overflow-x-auto border-b border-line px-4 [scrollbar-width:none] sm:mx-0 sm:mt-6 sm:gap-2 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {TABS.map(({ id, es, en, Icon }) => {
          const on = tab === id;
          const news = id === "pedidos" && my.unread > 0;
          return (
            <Link key={id} href={id === "perfil" ? "/profile" : `/profile?tab=${id}`} replace scroll={false} aria-current={on ? "page" : undefined}
              className={`flex min-h-12 flex-1 flex-shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-[3px] px-2 text-[15px] min-[380px]:px-2.5 font-semibold transition-colors sm:flex-none sm:px-4 ${on ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"}`}>
              <Icon size={18} className="hidden sm:block" aria-hidden /> {EN ? en : es}
              {news
                ? <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold tabular-nums text-on-primary">{my.unread}<span className="sr-only"> {EN ? "new messages" : "mensajes nuevos"}</span></span>
                : !!count[id] && <span className="hidden text-[13px] font-medium tabular-nums text-subtle sm:inline">{count[id]}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="mt-5 sm:mt-6">
        {tab === "pedidos" ? <OrdersTab EN={EN} my={my} />
          : tab === "seguridad" ? <SecurityTab user={user} EN={EN} onSignOut={onSignOut} />
          : tab === "wishlist" ? <WishlistTab EN={EN} />
          : <DetailsTab user={user} EN={EN} />}
      </div>
    </>
  );
}

function SignedOut({ ask }: { ask: boolean }) {
  const EN = usePreferences().lang === "EN";
  const { openModal, view } = useAuthModal();
  // Se abre sola una vez al llegar sin sesión (no cuando acaba de cerrarla); si la cierra, quedan los botones de abajo.
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current || !ask) return;
    asked.current = true;
    if (!view) openModal("login"); // desde /register?next=/profile ya viene abierta en «Crear cuenta»
  }, [openModal, ask, view]);
  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-10">
      <Empty as="h1" title={EN ? "Sign in to your account" : "Entra a tu cuenta"}
        desc={EN ? "Here you'll see your orders, their chats and your details." : "Aquí verás tus pedidos, sus chats y tus datos."}>
        <button type="button" onClick={() => openModal("login")} className="btn btn-primary">{EN ? "Sign in" : "Iniciar sesión"}</button>
        <button type="button" onClick={() => openModal("register")} className="btn btn-secondary">{EN ? "Create account" : "Crear cuenta"}</button>
        <Link href="/mi-pedido" className="btn btn-ghost w-full text-sm"><PackageSearch size={18} aria-hidden /> {EN ? "I bought without an account" : "Compré sin cuenta"}</Link>
      </Empty>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div role="status" aria-label="Cargando" className="animate-pulse">
      <div className="panel flex items-center gap-4 p-4 sm:p-6">
        <span className="h-16 w-16 rounded-2xl bg-line-soft" />
        <span className="space-y-2.5"><span className="block h-6 w-40 rounded bg-line-soft" /><span className="block h-4 w-52 rounded bg-line-soft" /></span>
      </div>
      <div className="mt-6 h-12 rounded-xl bg-line-soft" />
      <div className="mt-6 grid gap-5 lg:grid-cols-2"><div className="panel h-72" /><div className="panel h-72" /></div>
    </div>
  );
}
