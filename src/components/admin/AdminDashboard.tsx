"use client";
// Panel de administración: marco, navegación y avisos. Cada sección vive en su archivo (./panel y ./Tab…).
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CloudOff } from "lucide-react";
import { useAdminAuth } from "@/context/AdminAuthContext";
import { holdBackStep } from "@/lib/backStep";
import { isPhone, useFitView, usePhone } from "@/lib/phoneView";
import { onPushOpen } from "@/lib/push";
import { clearDrafts, TabChats, type StatusOpts } from "./AdminChat";
import { InstallGuide, useInstall } from "./AdminInstall";
import { AdminBell, AdminPushBanner, AdminPushHelp, useAdminPush } from "./AdminPush";
import type { ComplaintDrafts } from "./TabReclamos";
import { adminFetch, loginUrl, pushStatus, rememberPlace } from "./panel/api";
import { AskHost, SnackHost } from "./panel/ask";
import { relativeTime } from "./panel/format";
import { NoticeToasts, type Notice } from "./panel/notices";
import { AdminGuide, preloadSections, TabEntregas, TabFlujo, TabProductos, TabReclamos, TabResenas, TabSeguridad, TabTemporada } from "./panel/sections";
import { BottomNav, MobileMenu, NAV, Sidebar, Topbar, type Badges } from "./panel/shell";
import TabClientes from "./panel/TabClientes";
import TabInicio from "./panel/TabInicio";
import TabPedidos from "./panel/TabPedidos";
import { CLIENTS_VIEW, ORDERS_VIEW, type ClientsView, type ComplaintsSummary, type GoTo, type OrdersView, type SetView } from "./panel/types";
import { useNotices } from "./panel/useNotices";
import { useOrders } from "./panel/useOrders";
import { countTodo, isStalePending, waitingList } from "./panel/waiting";

type Admin = NonNullable<ReturnType<typeof useAdminAuth>["admin"]>;
const isTab = (t: string | null): t is string => !!t && NAV.some((n) => n.id === t);
const isChat = (c: string | null): c is string => !!c && /^\d{1,12}$/.test(c);
const nameOf = (tab: string | null) => NAV.find((n) => n.id === tab)?.label ?? null;
const urlOf = (tab: string) => (tab === "dashboard" ? "/admin" : `/admin?tab=${tab}`);
const NAV_KEY = "kidstore_admin_nav"; // menú plegado en este equipo
// Las respuestas a medias del Libro de Reclamaciones. Con el mismo comienzo que los borradores del chat: clearDrafts() también
// las borra al cerrar sesión.
const REPLIES_KEY = "kidstore_admin_draft:reclamos";
const savedReplies = (): Record<string, string> => { try { return JSON.parse(sessionStorage.getItem(REPLIES_KEY) ?? "{}") ?? {}; } catch { return {}; } };

export default function AdminDashboard() {
  const router = useRouter();
  const { admin, loading, logoutAdmin } = useAdminAuth();
  const out = useRef(false); // salió a propósito: al volver a entrar empieza en Inicio
  useEffect(() => { if (!loading && !admin && !out.current) router.replace(loginUrl()); }, [admin, loading, router]);

  if (loading || !admin) return (
    <div role="status" className="flex min-h-dvh items-center justify-center bg-page">
      <span aria-hidden className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /><span className="sr-only">Abriendo el panel…</span>
    </div>
  );
  // El panel solo se dibuja en el navegador y con la sesión lista: por eso puede leer la dirección al empezar.
  return <Panel admin={admin} onLogout={() => { out.current = true; clearDrafts(); void logoutAdmin(); router.push("/admin/login"); }} />;
}

function Panel({ admin, onLogout }: { admin: Admin; onLogout: () => void }) {
  const push = useAdminPush(), install = useInstall();
  const notices = useNotices(push.state === "on");
  const { orders, clientes, usersReady, usersFailed, now, lastSync, failed, reload, want, history } = useOrders(notices.announce);
  const synced = lastSync !== null;

  // ── Dónde estamos ──
  const [start] = useState(() => new URLSearchParams(window.location.search));
  const [tab, setTab] = useState(() => { const t = start.get("tab"); return isChat(start.get("chat")) ? "chats" : isTab(t) ? t : "dashboard"; });
  // El chat abierto: lo eligen la lista, los avisos y las demás pestañas («Revisar pago», «Abrir el chat»).
  const [chatId, setChatId] = useState<string | null>(() => { const c = start.get("chat"); return isChat(c) ? c : null; });
  const [from, setFrom] = useState<string | null>(null); // de qué pestaña se vino al chat (para «Volver a Pedidos»)
  const [menu, setMenu] = useState(false);
  const [narrow, setNarrow] = useState(() => { try { return localStorage.getItem(NAV_KEY) === "1"; } catch { return false; } });
  const main = useRef<HTMLElement>(null);
  const scrolls = useRef(new Map<string, number>()); // cada pestaña vuelve a donde la dejaste

  // Los filtros viven aquí y no en su pestaña: siguen iguales al ir a un chat y volver.
  const [ordersView, setOrdersView] = useState<OrdersView>(ORDERS_VIEW);
  const [clientsView, setClientsView] = useState<ClientsView>(CLIENTS_VIEW);
  const patchOrders = useCallback<SetView<OrdersView>>((c) => setOrdersView((v) => ({ ...v, ...(typeof c === "function" ? c(v) : c) })), []);
  const patchClients = useCallback<SetView<ClientsView>>((c) => setClientsView((v) => ({ ...v, ...(typeof c === "function" ? c(v) : c) })), []);

  const current = useRef(tab);
  const show = useCallback((t: string, origin: string | null) => {
    if (main.current) scrolls.current.set(current.current, main.current.scrollTop);
    current.current = t;
    setMenu(false);
    startTransition(() => { setTab(t); setFrom(origin); }); // con el código de la sección ya bajado, entra sin pasar por el hueco de carga
  }, []);
  /** Cambia de pestaña y lo anota en el historial: el «atrás» del celular vuelve a la anterior y recargar no te saca de aquí. */
  const go = useCallback((t: string, origin: string | null = null) => {
    if (t !== current.current) {
      if (t === "chats" && !origin && isPhone()) setChatId(null); // en el celular, «Chats» es la lista
      const state = { ksPanel: origin ?? "" }, step = window.history.state?.ksDialog ? "replaceState" : "pushState"; // el menú del celular ya ocupa un paso
      window.history[step](state, "", urlOf(t));
    }
    show(t, origin);
  }, [show]);
  const goTo = useCallback<GoTo>((t, view) => {
    if (view) { setOrdersView({ ...ORDERS_VIEW, ...view }); scrolls.current.delete("pedidos"); }
    go(t);
    if (view) scrolls.current.delete("pedidos");
  }, [go]);
  const { closeOf } = notices;
  // El chat que se está viendo: si se cierra la sesión, al volver a entrar se abre ese.
  const seen = useRef(chatId);
  const onSelect = useCallback((dbId: string) => { seen.current = dbId; rememberPlace(`/admin?chat=${dbId}`); closeOf(dbId); }, [closeOf]);
  useEffect(() => { rememberPlace(tab === "chats" && seen.current ? `/admin?chat=${seen.current}` : urlOf(tab)); }, [tab]);
  const opened = useRef(chatId);
  useEffect(() => { opened.current = chatId; }, [chatId]);
  const openChat = useCallback((dbId: string) => {
    // Tocó un aviso del chat que ya está viendo: se queda como está, con lo que tenga abierto encima y su «atrás».
    if (current.current === "chats" && opened.current === dbId) { setMenu(false); closeOf(dbId); return; }
    seen.current = dbId;
    setChatId(dbId);
    const here = current.current;
    go("chats", here === "chats" ? null : here);
    closeOf(dbId);
  }, [go, closeOf]);

  // Ese pedido todavía no está en la lista (es antiguo y el historial sigue llegando): se pide aparte.
  useEffect(() => { if (synced && chatId) want(chatId); }, [synced, chatId, want]);

  // ── En el celular, un chat abierto ocupa toda la pantalla ── (sin cabecera ni barra de abajo: ese sitio es de los mensajes)
  const phone = usePhone(), root = useRef<HTMLDivElement>(null);
  const talking = tab === "chats" && chatId !== null && orders.some((o) => o.dbId === chatId), full = phone && talking;
  useFitView(full, root);
  const cameFrom = from && from !== tab ? from : null;
  const goBack = () => { if (window.history.state?.ksPanel === from) window.history.back(); else go(from ?? "dashboard"); };
  // El «atrás» del celular vuelve a la lista. Si se vino de otra pestaña no hace falta: ese cambio ya ocupa su paso.
  const step = full && !cameFrom;
  useEffect(() => (step ? holdBackStep(() => setChatId(null)) : undefined), [step]);

  useLayoutEffect(() => { if (main.current) main.current.scrollTop = scrolls.current.get(tab) ?? 0; }, [tab]);

  useEffect(() => {
    if (start.get("chat")) window.history.replaceState(null, "", urlOf(current.current)); // el chat ya se abrió: recargar no debe volver a abrirlo
    const onPop = () => {
      const t = new URLSearchParams(window.location.search).get("tab"), next = isTab(t) ? t : "dashboard";
      if (next === current.current) return;
      const origin = window.history.state?.ksPanel || null;
      if (next === "chats" && !origin && isPhone()) setChatId(null); // esa entrada era la lista
      show(next, origin);
    };
    window.addEventListener("popstate", onPop);
    // Avisos push: /admin?chat=<id> abre ese chat; /admin?tab=<pestaña> abre la pestaña.
    const off = onPushOpen((url) => {
      const q = new URL(url, window.location.origin).searchParams, chat = q.get("chat"), t = q.get("tab");
      if (isChat(chat)) openChat(chat); else if (isTab(t)) go(t);
    });
    return () => { window.removeEventListener("popstate", onPop); off(); };
  }, [start, show, go, openChat]);

  // ── Libro de Reclamaciones: cuántas hojas faltan responder (null = aún no se sabe) ──
  const [complaints, setComplaints] = useState<ComplaintsSummary | null>(null);
  const [drafts, setDrafts] = useState<ComplaintDrafts>(() => ({ openId: null, replies: savedReplies() }));
  useEffect(() => {
    try { if (Object.values(drafts.replies).some(Boolean)) sessionStorage.setItem(REPLIES_KEY, JSON.stringify(drafts.replies)); else sessionStorage.removeItem(REPLIES_KEY); } catch { /* sin almacenamiento */ }
  }, [drafts.replies]);
  // Inicio sale entero de una vez: un reclamo urgente va arriba del todo y, si llegara después, empujaría lo que ibas a tocar.
  const [asked, setAsked] = useState(false);
  const loadComplaints = useCallback(async () => {
    const res = await adminFetch("/api/admin-complaints?summary=1").catch(() => null);
    const json = res?.ok ? await res.json().catch(() => null) : null;
    if (json?.success) setComplaints(json);
    setAsked(true);
  }, []);
  useEffect(() => {
    const first = setTimeout(() => void loadComplaints(), 0), iv = setInterval(() => void loadComplaints(), 60_000);
    const enough = setTimeout(() => setAsked(true), 2_500); // si tarda, los pedidos no esperan más
    return () => { clearTimeout(first); clearInterval(iv); clearTimeout(enough); };
  }, [loadComplaints]);
  const urgentLaw = !!(complaints?.soon || complaints?.overdue);

  useEffect(() => {
    if (!synced) return;
    const timer = setTimeout(preloadSections, 4_000);
    return () => clearTimeout(timer);
  }, [synced]);

  // ── Lo que falta por hacer ──
  const waiting = useMemo(() => waitingList(orders, now), [orders, now]);
  const todo = countTodo(orders, waiting, now) + (complaints?.open ?? 0);
  const badges: Badges = {
    dashboard: todo,
    // Mensajes sin leer; un problema sin resolver cuenta aunque ya hayas leído el chat.
    chats: orders.reduce((n, o) => n + (o.hasProof ? Math.max(o.chatUnread, o.chatProblem ? 1 : 0) : 0), 0),
    pedidos: orders.filter((o) => o.status === "verificar" || o.newProof || (o.status === "pendiente" && !isStalePending(o, now))).length,
    resenas: orders.filter((o) => o.reviewStatus === "pending").length,
    reclamos: complaints?.open ?? 0,
  };
  // Pestaña del navegador: "(3) Panel — KidStore" mientras haya cosas por hacer.
  useEffect(() => { document.title = todo > 0 ? `(${todo}) Panel — KidStore` : "Panel — KidStore"; }, [todo]);

  // El chat puede mandar capturas de la entrega o del reembolso. `from`: el estado que se está viendo, para no pisar lo que
  // otra persona acaba de cambiar.
  const setStatusFromChat = useCallback((dbId: string, ui: string, opts?: StatusOpts & { from?: string }) =>
    pushStatus(dbId, ui, { ...opts, from: opts?.from ?? orders.find((o) => o.dbId === dbId)?.status }), [orders]);
  const openNotice = (n: Notice) => { notices.close(n.key); if (n.hasProof) openChat(n.dbId); else goTo("pedidos", { openId: n.dbId }); };
  const shell = { tab, badges, admin, onLogout };
  const retry = () => void reload();

  return (
    <div ref={root} className={`screen-h flex overflow-hidden bg-page text-ink ${full ? "fixed inset-x-0 top-0 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" : ""}`}>
      <a href="#contenido" className="sr-only z-[100] rounded-lg bg-card px-4 py-3 font-bold text-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Saltar al contenido</a>
      <Sidebar {...shell} onGo={go} narrow={narrow} onNarrow={(v) => { setNarrow(v); try { localStorage.setItem(NAV_KEY, v ? "1" : "0"); } catch { /* sin almacenamiento */ } }} />
      <MobileMenu {...shell} onGo={go} open={menu} onClose={() => setMenu(false)} onInstall={install.way === "none" ? undefined : install.start} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar tab={tab} hidden={full} back={nameOf(cameFrom)} onBack={goBack}
          sync={lastSync ? `Actualizado ${relativeTime(new Date(lastSync).toISOString(), now)}` : ""} onReload={() => reload(true)} onMenu={() => setMenu(true)} alert={urgentLaw ? "hay reclamos por vencer" : ""}
          bell={<AdminBell push={push} notices={notices.log} unseen={notices.unseen} onSeen={notices.seeAll} onOpen={openNotice} />} />

        {failed && synced && (
          <p role="status" className="flex flex-shrink-0 items-center gap-2 border-b border-line bg-danger-soft px-4 py-2 text-[13px] text-danger lg:px-6">
            <CloudOff size={16} aria-hidden className="flex-shrink-0" /> <span><b>Sin conexión con el servidor.</b> Ves los datos de {relativeTime(new Date(lastSync).toISOString(), now).replace("ahora mismo", "hace un momento")}; se reintenta solo.</span>
          </p>
        )}
        {tab === "chats" && <NoticeToasts inline items={notices.live} onOpen={openNotice} onClose={notices.close} />}

        <main ref={main} id="contenido" tabIndex={-1} className={`relative min-h-0 flex-1 outline-none ${tab === "chats" ? "overflow-hidden lg:p-4 [&>*]:!h-full" : "overflow-y-auto overflow-x-hidden px-4 py-5 [scrollbar-gutter:stable] lg:px-6 lg:py-6"}`}>
          {tab === "dashboard" && (
            <>
              <div className="mx-auto max-w-[1560px]"><AdminPushBanner push={push} install={install} /></div>
              <TabInicio name={admin.name} orders={orders} waiting={waiting} now={now} synced={synced && asked} failed={failed && !synced} history={history} complaints={complaints} onGo={goTo} onOpenChat={openChat} onRetry={retry} />
            </>
          )}
          {tab === "pedidos" && <TabPedidos orders={orders} clientes={clientes} now={now} synced={synced} failed={failed} history={history} view={ordersView} setView={patchOrders} onOpenChat={openChat} onRetry={retry} />}
          {tab === "chats" && <TabChats orders={orders} now={now} selected={chatId} onOpen={setChatId} onBack={cameFrom ? goBack : () => setChatId(null)} backTo={nameOf(cameFrom)} onSetStatus={setStatusFromChat} onSelect={onSelect}
            synced={synced} syncError={failed && !synced} onRetry={retry} />}
          {tab === "resenas" && <TabResenas onOpenChat={openChat} onChanged={retry} />}
          {tab === "reclamos" && <TabReclamos drafts={drafts} setDrafts={setDrafts} onOpenChat={openChat} onChanged={loadComplaints}
            findOrder={(ref, email) => orders.find((o) => o.hasProof && o.id === ref && o.email.toLowerCase() === email.toLowerCase())?.dbId ?? null} />}
          {tab === "clientes" && <TabClientes clientes={clientes} orders={orders} now={now} synced={synced && (usersReady || usersFailed)} failed={failed} history={history} view={clientsView} setView={patchClients} onGo={goTo} onRetry={retry} />}
          {tab === "visibilidad" && <TabProductos onSecurity={() => go("seguridad")} />}
          {tab === "temporada" && <TabTemporada />}
          {tab === "flujo" && <TabFlujo />}
          {tab === "auto" && <TabEntregas onOpenChat={openChat} />}
          {tab === "seguridad" && <TabSeguridad />}
          {tab === "guia" && <AdminGuide />}
        </main>
        {!full && <BottomNav {...shell} onGo={go} />}
      </div>

      {tab !== "chats" && <NoticeToasts inline={false} items={notices.live} onOpen={openNotice} onClose={notices.close} />}
      <AdminPushHelp push={push} />
      <InstallGuide open={install.guide} onClose={install.close} way={install.way} />
      <AskHost />
      <SnackHost overChat={full} />
    </div>
  );
}
