"use client";
// Marco del panel: menú lateral (plegable en la PC), menú del celular, barra de abajo y cabecera.
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  ArrowLeft, BookMarked, BookOpen, ExternalLink, EyeOff, LayoutDashboard, LogOut, Menu, MessageCircle, PanelLeftClose, PanelLeftOpen,
  RefreshCw, ShieldCheck, ShoppingBag, Smartphone, Sparkles, Star, ToggleRight, Users, Zap, type LucideIcon,
} from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { ThemeButton, ThemeSelect } from "@/components/ui/ThemeToggle";

interface NavItem { id: string; Icon: LucideIcon; label: string; short?: string; desc: string }
/** Menú agrupado; cada sección dice para qué sirve (para cualquier administrador nuevo). */
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  { title: "Día a día", items: [
    { id: "dashboard",   Icon: LayoutDashboard, label: "Inicio",   desc: "Quién espera algo de ti y cómo van las ventas" },
    { id: "chats",       Icon: MessageCircle,   label: "Chats",    desc: "Habla con el cliente, confirma y entrega" },
    { id: "pedidos",     Icon: ShoppingBag,     label: "Pedidos",  desc: "Todos los pedidos y su estado" },
    { id: "clientes",    Icon: Users,           label: "Clientes", desc: "Quién compró y quién tiene cuenta" },
    { id: "resenas",     Icon: Star,            label: "Reseñas",  desc: "Se publican solas; revisa las retenidas" },
    { id: "reclamos",    Icon: BookMarked,      label: "Reclamos", desc: "Libro de Reclamaciones: 15 días hábiles para responder" },
  ] },
  { title: "Tienda", items: [
    { id: "auto",        Icon: Zap,             label: "Entregas automáticas", desc: "Recargas y regalos que se entregan solos" },
    { id: "flujo",       Icon: ToggleRight,     label: "Cobro con captura", desc: "Qué juegos piden captura y usan chat" },
    { id: "visibilidad", Icon: EyeOff,          label: "Qué se muestra", desc: "Ocultar juegos, pestañas o productos" },
    { id: "temporada",   Icon: Sparkles,        label: "Temporada", desc: "Decoración de fechas especiales" },
  ] },
  { title: "Configuración", items: [
    { id: "seguridad",   Icon: ShieldCheck,     label: "Seguridad", desc: "Verificación en dos pasos, respaldos, aparatos con avisos y movimientos" },
    { id: "guia",        Icon: BookOpen,        label: "Guía rápida", desc: "Cómo atender un pedido, paso a paso" },
  ] },
];
export const NAV = NAV_GROUPS.flatMap((g) => g.items);
const BOTTOM = ["dashboard", "chats", "pedidos", "clientes"];

export type Badges = Partial<Record<string, number>>;
const cap = (n: number) => (n > 99 ? "99+" : String(n));
const badgeStyle = (id: string) => ({ background: id === "chats" ? "var(--ok)" : "var(--warn)", color: "var(--card)" });
const Badge = ({ id, n, className = "" }: { id: string; n: number; className?: string }) => (
  <span className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums ${className}`} style={badgeStyle(id)}>{cap(n)}</span>
);

function NavList({ tab, badges, narrow = false, onGo }: { tab: string; badges: Badges; narrow?: boolean; onGo: (id: string) => void }) {
  return NAV_GROUPS.map((g, i) => (
    <div key={g.title} className={i ? (narrow ? "mt-2 border-t border-line-soft pt-2" : "mt-4") : ""}>
      <p className={narrow ? "sr-only" : "mb-1 px-3 text-xs font-bold text-subtle"}>{g.title}</p>
      <ul className="space-y-0.5">
        {g.items.map(({ id, Icon, label, desc }) => {
          const on = tab === id, n = badges[id] ?? 0;
          return (
            <li key={id}>
              <button type="button" onClick={() => onGo(id)} aria-current={on ? "page" : undefined} title={narrow ? label : desc}
                aria-label={narrow ? `${label}${n ? `, ${n} por atender` : ""}` : undefined}
                className={`relative flex w-full items-center gap-3 rounded-xl text-left text-sm font-semibold transition-colors max-lg:min-h-12 ${narrow ? "h-11 justify-center" : "min-h-10 px-3"} ${on ? "bg-primary-soft text-primary" : "text-muted hover:bg-card-hover hover:text-ink"}`}>
                <Icon size={19} aria-hidden className="flex-shrink-0" />
                {!narrow && <span className="min-w-0 flex-1 truncate">{label}</span>}
                {n > 0 && <Badge id={id} n={n} className={narrow ? "absolute right-1 top-0.5 !h-[18px] !min-w-[18px] !px-1 !text-[11px]" : ""} />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

interface AdminInfo { name: string; email: string; role?: string }
function Account({ admin, onLogout, narrow = false }: { admin: AdminInfo; onLogout: () => void; narrow?: boolean }) {
  const out = (
    <button type="button" onClick={onLogout} aria-label="Cerrar sesión" title="Cerrar sesión"
      className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl text-danger hover:bg-danger-soft"><LogOut size={18} aria-hidden /></button>
  );
  if (narrow) return out;
  return (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-on-primary">{(admin.name || "A")[0].toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold text-ink">{admin.name}</p>
        <p className="truncate text-xs text-subtle" title={admin.email}>{admin.role === "owner" ? "Propietario" : "Colaborador"} · {admin.email}</p>
      </div>
      {out}
    </div>
  );
}

interface ShellProps { tab: string; badges: Badges; admin: AdminInfo; onGo: (id: string) => void; onLogout: () => void }

export function Sidebar({ tab, badges, admin, onGo, onLogout, narrow, onNarrow }: ShellProps & { narrow: boolean; onNarrow: (v: boolean) => void }) {
  return (
    <aside className={`hidden flex-shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex ${narrow ? "w-[72px]" : "w-[248px]"}`}>
      <div className={`flex h-16 flex-shrink-0 items-center ${narrow ? "justify-center" : "justify-between pl-4 pr-2"}`}>
        {narrow
          ? <Image src="/brand/kidstore-isotipo.png" alt="KidStore" width={40} height={40} className="h-9 w-9 object-contain" />
          : <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={138} height={36} className="h-9 w-auto object-contain" />}
        {!narrow && (
          <button type="button" onClick={() => onNarrow(true)} aria-label="Plegar el menú" title="Plegar el menú" className="btn btn-ghost btn-icon"><PanelLeftClose size={19} aria-hidden /></button>
        )}
      </div>
      <nav aria-label="Secciones del panel" className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        {narrow && (
          <button type="button" onClick={() => onNarrow(false)} aria-label="Desplegar el menú" title="Desplegar el menú"
            className="mb-1 flex h-11 w-full items-center justify-center rounded-xl text-muted hover:bg-card-hover hover:text-ink"><PanelLeftOpen size={19} aria-hidden /></button>
        )}
        <NavList tab={tab} badges={badges} narrow={narrow} onGo={onGo} />
      </nav>
      <div className={`flex-shrink-0 space-y-2 border-t border-line-soft p-2.5 ${narrow ? "flex flex-col items-center" : ""}`}>
        {narrow ? <ThemeButton className="btn btn-ghost btn-icon" /> : <ThemeSelect className="[&_button]:px-1.5 [&_svg]:hidden" />}
        <Account admin={admin} onLogout={onLogout} narrow={narrow} />
      </div>
    </aside>
  );
}

/** `onInstall`: solo si aún no está instalado en este celular. */
export function MobileMenu({ open, onClose, tab, badges, admin, onGo, onLogout, onInstall }: ShellProps & { open: boolean; onClose: () => void; onInstall?: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Menú" variant="drawer" width={320} bodyClassName="px-3 py-3"
      footer={<div className="space-y-3"><ThemeSelect /><Account admin={admin} onLogout={onLogout} /></div>}>
      <nav aria-label="Secciones del panel"><NavList tab={tab} badges={badges} onGo={(id) => { onClose(); onGo(id); }} /></nav>
      {onInstall && (
        <button type="button" onClick={() => { onClose(); onInstall(); }} className="mt-4 flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-primary hover:bg-card-hover">
          <Smartphone size={19} aria-hidden /> Instalar en este celular
        </button>
      )}
      <Link href="/" target="_blank" className="mt-4 flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-card-hover hover:text-ink">
        <ExternalLink size={19} aria-hidden /> Ver la tienda
      </Link>
    </Dialog>
  );
}

/** Celular: lo de todos los días a un toque. */
export function BottomNav({ tab, badges, onGo }: { tab: string; badges: Badges; onGo: (id: string) => void }) {
  return (
    <nav aria-label="Lo de todos los días" className="flex-shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-4">
        {BOTTOM.map((id) => {
          const { Icon, label } = NAV.find((n) => n.id === id)!, on = tab === id, n = badges[id] ?? 0;
          return (
            <li key={id}>
              <button type="button" onClick={() => onGo(id)} aria-current={on ? "page" : undefined}
                className={`flex h-14 w-full flex-col items-center justify-center gap-1 text-xs font-bold ${on ? "text-primary" : "text-muted"}`}>
                <span className="relative">
                  <Icon size={21} aria-hidden />
                  {n > 0 && <Badge id={id} n={n} className="absolute -top-2 left-3 !h-[18px] !min-w-[18px] !px-1 !text-[11px]" />}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** `alert`: algo urgente que en el celular solo se ve al abrir el menú. */
export function Topbar({ tab, hidden, back, onBack, sync, onReload, onMenu, bell, alert }: {
  tab: string; hidden: boolean; back: string | null; onBack: () => void; sync: string; onReload: () => Promise<void>; onMenu: () => void; bell: ReactNode; alert: string;
}) {
  const item = NAV.find((n) => n.id === tab);
  const [busy, setBusy] = useState(false);
  const reload = async () => { setBusy(true); await onReload(); setBusy(false); };
  // `sticky` y con fondo liso: así el iPhone la reconoce como cabecera y no difumina el título (hace eso con lo que queda bajo la hora).
  return (
    <header hidden={hidden} className="sticky top-0 z-30 flex h-14 flex-shrink-0 [&[hidden]]:hidden items-center gap-1 border-b border-line bg-surface pl-4 pr-1.5 lg:h-16 lg:gap-2 lg:px-6">
      {back && (
        <button type="button" onClick={onBack} title={`Volver a ${back}`} className="btn btn-ghost -ml-3 min-h-11 flex-shrink-0 px-3 text-[13px] lg:mr-1">
          <ArrowLeft size={18} aria-hidden /> <span><span className="max-sm:sr-only">Volver a </span>{back}</span>
        </button>
      )}
      <div className={`min-w-0 flex-1 ${back ? "max-sm:sr-only" : ""}`}>
        <h1 className="truncate text-[17px] font-bold leading-tight text-ink">{item?.label}</h1>
        <p className="hidden truncate text-[13px] text-subtle sm:block">{item?.desc}</p>
      </div>
      {back && <span className="flex-1 sm:hidden" />}
      <span className="hidden text-[13px] text-subtle xl:inline">{sync}</span>
      <button type="button" onClick={() => void reload()} aria-label="Actualizar" title={`Actualizar${sync ? ` · ${sync.toLowerCase()}` : ""}`} className="btn btn-ghost btn-icon"><RefreshCw size={18} aria-hidden className={busy ? "animate-spin" : ""} /></button>
      {bell}
      <Link href="/" target="_blank" className="btn btn-secondary btn-sm hidden lg:inline-flex"><ExternalLink size={15} aria-hidden /> Ver tienda</Link>
      <button type="button" onClick={onMenu} aria-label={`Abrir menú${alert ? `: ${alert}` : ""}`} className="btn btn-ghost btn-icon relative lg:hidden">
        <Menu size={22} aria-hidden />{alert && <span aria-hidden className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] bg-[var(--danger)]" />}
      </button>
    </header>
  );
}
