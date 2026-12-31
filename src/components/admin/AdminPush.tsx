"use client";
// Avisos del panel en este dispositivo (dic 2026): pedidos nuevos, pagos por verificar, mensajes de
// clientes, accesos recibidos, problemas y reseñas. Llegan aunque el panel esté cerrado o el celular
// bloqueado (Android, PC; en iPhone, con el panel añadido a la pantalla de inicio).
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, BellRing, CircleCheck, Loader2, Smartphone, TriangleAlert, X } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { devicePushState, deviceLabel, isIOS, isStandalone, pushSupported, subscribeDevice, type PushState } from "@/lib/push";
import { usePhone } from "@/lib/phoneView";
import { tone } from "@/lib/tones";
import { type Install, InstallGuide } from "./AdminInstall";
import { adminFetch } from "./panel/api";
import { snack } from "./panel/ask";
import { relativeTime } from "./panel/format";
import { NOTICE, type Notice } from "./panel/notices";

const FLAG = "kidstore_admin_push"; // este dispositivo activó los avisos del panel
const LATER = "kidstore_admin_install_later"; // aquí no quiere instalarlo

type Server = { ready: boolean; publicKey: string | null; devices: number };

/** Lo que ya se sabe sin preguntar: si este dispositivo nunca los activó, su tarjeta sale con la página y no empuja lo demás
 *  al llegar la respuesta. */
function firstGuess(): PushState | "loading" {
  try { if (localStorage.getItem(FLAG) === "1") return "loading"; } catch { return "loading"; /* sin almacenamiento */ }
  if (!pushSupported()) return isIOS() && !isStandalone() ? "ios-install" : "unsupported";
  return Notification.permission === "denied" ? "denied" : "off";
}

async function post(action: "subscribe" | "unsubscribe" | "test", body: unknown) {
  try {
    const res = await adminFetch(`/api/admin-push/${action}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok && json.success, devices: typeof json.devices === "number" ? json.devices : null, error: json.error as string | undefined };
  } catch {
    return { ok: false, devices: null, error: "Sin conexión." };
  }
}

export interface AdminPush {
  state: PushState | "loading";
  server: Server | null;
  busy: boolean;
  help: boolean;
  setHelp: (v: boolean) => void;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  test: () => Promise<void>;
}

export function useAdminPush(): AdminPush {
  const [state, setState] = useState(firstGuess);
  const [server, setServer] = useState<Server | null>(null);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const endpoint = useRef<string | null>(null);
  const asking = useRef<Promise<Server> | null>(null);

  useEffect(() => {
    let alive = true;
    asking.current = adminFetch("/api/admin-push").then((r) => r.json()).catch(() => null)
      .then((srv) => (srv?.success ? { ready: !!srv.ready, publicKey: srv.publicKey ?? null, devices: srv.devices ?? 0 } : { ready: false, publicKey: null, devices: 0 }));
    const answer = asking.current;
    (async () => {
      const [dev, s] = await Promise.all([devicePushState().catch(() => ({ state: "unsupported" as PushState, sub: null })), answer]);
      if (!alive) return;
      setServer(s);
      const flagged = localStorage.getItem(FLAG) === "1";
      let st = dev.state, sub = dev.sub;
      if (st === "on" && !flagged) st = "off";             // la suscripción es de "Mi pedido", no del panel
      // Los había activado aquí y el navegador se deshizo de la suscripción (el iPhone lo hace a veces): con el permiso dado, se
      // recupera sola.
      if (st === "off" && flagged && !sub && s.publicKey && Notification.permission === "granted") {
        sub = await subscribeDevice(s.publicKey).catch(() => null);
        if (!alive) return;
        if (sub) st = "on";
      }
      if (st === "on" && sub && s.ready) {
        // Se vuelve a registrar por si el servidor la olvidó (claves nuevas, limpieza…).
        endpoint.current = sub.endpoint;
        const r = await post("subscribe", { subscription: sub.toJSON(), label: deviceLabel() });
        if (!alive) return;
        if (r.ok && r.devices !== null) setServer({ ...s, devices: r.devices });
        if (!r.ok) st = "off";
      }
      // (Con el permiso dado se queda anotado: si ahora falló la conexión, se recupera la próxima vez.)
      if (st !== "on" && flagged && !sub && (!pushSupported() || Notification.permission !== "granted")) localStorage.removeItem(FLAG);
      setState(st);
    })();
    return () => { alive = false; };
  }, []);

  // Los desbloqueó en la configuración del celular y volvió: ya puede activarlos, sin recargar.
  useEffect(() => {
    if (state !== "denied") return;
    const look = () => { if (document.visibilityState === "visible" && Notification.permission !== "denied") { setHelp(false); setState("off"); } };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [state]);

  const enable = useCallback(async () => {
    if (state === "denied" || state === "ios-install" || state === "unsupported") { setHelp(true); return; }
    setBusy(true);
    const srv = server ?? await asking.current; // el botón ya se ve antes de que responda el servidor
    if (!srv?.ready || !srv.publicKey) {
      snack({ text: "Los avisos aún no están configurados en el servidor (faltan las claves VAPID).", ok: false });
      setBusy(false);
      return;
    }
    try {
      const sub = await subscribeDevice(srv.publicKey);
      const r = await post("subscribe", { subscription: sub.toJSON(), label: deviceLabel() });
      if (!r.ok) throw new Error(r.error || "No se pudieron activar los avisos.");
      localStorage.setItem(FLAG, "1");
      endpoint.current = sub.endpoint;
      setServer((s) => (s ? { ...s, devices: r.devices ?? s.devices } : s));
      setState("on");
      const t = await post("test", { endpoint: sub.endpoint });
      snack({ text: t.ok ? "¡Listo! Te enviamos un aviso de prueba." : "Avisos activados.", ok: true });
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (m === "denied") { setState("denied"); setHelp(true); }
      else if (m === "dismissed") snack({ text: "No se activaron: elige «Permitir» cuando el navegador pregunte.", ok: false });
      else snack({ text: m || "No se pudieron activar los avisos.", ok: false });
    } finally {
      setBusy(false);
    }
  }, [server, state]);

  const disable = useCallback(async () => {
    setBusy(true);
    const r = await post("unsubscribe", { endpoint: endpoint.current });
    localStorage.removeItem(FLAG);
    setServer((s) => (s ? { ...s, devices: r.devices ?? Math.max(0, s.devices - 1) } : s));
    setState("off");
    setBusy(false);
    snack({ text: "Avisos desactivados en este dispositivo.", ok: true });
  }, []);

  const test = useCallback(async () => {
    setBusy(true);
    const r = await post("test", { endpoint: endpoint.current });
    setBusy(false);
    snack(r.ok ? { text: "Aviso de prueba enviado: debería llegarte en unos segundos.", ok: true }
                : { text: r.error || "No se pudo enviar el aviso de prueba.", ok: false });
  }, []);

  return { state, server, busy, help, setHelp, enable, disable, test };
}

/* ── Campana de la cabecera: lo último que llegó y los avisos de este dispositivo ─────────── */

export function AdminBell({ push, notices, unseen, onSeen, onOpen }: {
  push: AdminPush; notices: Notice[]; unseen: number; onSeen: () => void; onOpen: (n: Notice) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const { state, server, busy } = push;
  const on = state === "on", off = state === "off" || state === "ios-install";

  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={box} className="flex-shrink-0 sm:relative">
      <button type="button" aria-expanded={open} aria-label={`Avisos${unseen ? `: ${unseen} sin ver` : ""}${off ? " (sin activar en este dispositivo)" : ""}`} title="Avisos"
        onClick={() => { setOpen((v) => !v); onSeen(); }} className={`btn btn-ghost btn-icon relative ${open ? "bg-card-hover text-ink" : ""}`}>
        {on ? <BellRing size={19} aria-hidden /> : state === "denied" ? <BellOff size={19} aria-hidden /> : <Bell size={19} aria-hidden />}
        {unseen > 0
          ? <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[11px] font-bold text-[var(--card)]">{unseen > 9 ? "9+" : unseen}</span>
          : off && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[var(--warn)]" />}
      </button>
      {open && (
        <div role="dialog" aria-label="Avisos" className="absolute left-3 right-3 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-card text-ink shadow-float sm:left-auto sm:right-0 sm:w-[380px]">
          <p className="border-b border-line-soft px-4 py-3 text-sm font-bold">Últimos avisos</p>
          {notices.length ? (
            <ul className="max-h-[46vh] overflow-y-auto py-1">
              {notices.map((n) => {
                const { Icon, tone: t } = NOTICE[n.kind];
                return (
                  <li key={n.key}>
                    <button type="button" onClick={() => { setOpen(false); onOpen(n); }} className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-card-hover">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={tone(t)}><Icon size={17} aria-hidden /></span>
                      <span className="min-w-0 flex-1 text-[13px]"><b className="block truncate">{n.title}</b><span className="block truncate text-muted">{n.detail}</span></span>
                      <span className="flex-shrink-0 text-xs text-subtle">{relativeTime(n.at)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="px-4 py-5 text-[13px] text-muted">Aquí verás los pedidos y mensajes que lleguen mientras tienes el panel abierto.</p>}

          <div className="space-y-2.5 border-t border-line-soft bg-sunken/60 px-4 py-3.5 text-[13px] text-muted">
            {on ? (
              <>
                <p className="flex gap-2"><CircleCheck size={17} aria-hidden className="mt-0.5 flex-shrink-0 text-ok" />
                  <span>Este dispositivo recibe avisos aunque el panel esté cerrado.{server ? ` Activos en ${server.devices} ${server.devices === 1 ? "dispositivo" : "dispositivos"} del equipo.` : ""}</span></p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => { setOpen(false); void push.test(); }} className="btn btn-secondary btn-sm"><Bell size={15} aria-hidden /> Enviar aviso de prueba</button>
                  <button type="button" disabled={busy} onClick={() => { setOpen(false); void push.disable(); }} className="btn btn-ghost btn-sm">Desactivar aquí</button>
                </div>
              </>
            ) : state === "loading" ? <p>Revisando los avisos de este dispositivo…</p>
            : state === "unsupported" ? (
              <p className="flex gap-2"><BellOff size={17} aria-hidden className="mt-0.5 flex-shrink-0" /> Este navegador no permite avisos. Usa Chrome, Edge o Firefox.</p>
            ) : (
              <>
                <p className="flex gap-2"><TriangleAlert size={17} aria-hidden className="mt-0.5 flex-shrink-0 text-warn" />
                  <span>{state === "denied" ? "Los avisos están bloqueados en este navegador." : state === "ios-install" ? "Para que te lleguen avisos a este iPhone, instala el panel en tu pantalla de inicio." : "Con el panel cerrado no te enteras de lo que llega a este dispositivo."}</span></p>
                <button type="button" disabled={busy} onClick={() => { setOpen(false); void push.enable(); }} className="btn btn-primary btn-sm">
                  {busy ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Bell size={15} aria-hidden />} {state === "denied" ? "Cómo desbloquearlos" : state === "ios-install" ? "Instalar el panel" : "Activar avisos"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Tarjeta del Inicio (si este dispositivo aún no tiene avisos, o el celular no tiene el panel instalado) ──────── */

export function AdminPushBanner({ push, install }: { push: AdminPush; install: Install }) {
  const { state, server, busy } = push, phone = usePhone();
  const [later, setLater] = useState(() => { try { return localStorage.getItem(LATER) === "1"; } catch { return false; } });
  const ios = state === "ios-install", canInstall = phone && install.way !== "none";
  if (state === "loading") return null;
  // Con los avisos ya puestos (o sin poder tenerlos) queda lo de instalarlo, una sola vez.
  const onlyInstall = (state === "on" || state === "unsupported") && canInstall && !later;
  if (!ios && !onlyInstall && (state === "on" || state === "unsupported")) return null;
  const Icon = ios || onlyInstall ? Smartphone : Bell;
  return (
    <div className={`relative mb-5 flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 shadow-soft sm:flex-row sm:items-center${onlyInstall ? " sm:pr-14" : ""}`}>
      <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl max-sm:hidden" style={tone(onlyInstall ? "primary" : "warn")}><Icon size={20} aria-hidden /></span>
      <div className={`min-w-0 flex-1 ${onlyInstall ? "max-sm:pr-8" : ""}`}>
        <p className="text-[15px] font-bold text-ink">{ios ? "Instala el panel en tu celular" : onlyInstall ? "Instala el panel en este dispositivo" : state === "denied" ? "Los avisos están bloqueados aquí" : "Activa los avisos en este dispositivo"}</p>
        <p className="text-[13px] leading-snug text-muted">
          {ios ? "Es la única forma de que el iPhone te avise de pedidos y mensajes con la pantalla bloqueada. Y el panel se abre como una app."
            : onlyInstall ? "Se abre como una app, con más sitio para los chats."
            : <>Te avisamos al instante de pedidos nuevos, pagos por verificar y mensajes, aunque tengas el panel cerrado o el celular bloqueado.
              {/* Su sitio se guarda desde el principio: al llegar la respuesta no se mueve nada. */}
              <span className={server?.ready ? "" : "invisible"}> {server?.devices === 1 ? "Ya los tiene 1 dispositivo" : server?.devices ? `Ya los tienen ${server.devices} dispositivos` : "Todavía no los tiene ningún dispositivo"} del equipo.</span></>}
        </p>
      </div>
      <div className="flex flex-shrink-0 gap-2">
        {!onlyInstall && (
          <button type="button" onClick={() => void push.enable()} disabled={busy} className={`btn max-sm:flex-1 ${phone ? "btn-primary" : "btn-secondary"}`}>
            {busy ? <Loader2 size={16} aria-hidden className="animate-spin" /> : <Icon size={16} aria-hidden />}
            {state === "denied" || ios ? "Ver cómo" : "Activar avisos"}
          </button>
        )}
        {!ios && canInstall && <button type="button" onClick={install.start} className={`btn max-sm:flex-1 ${onlyInstall ? "btn-primary" : "btn-secondary"}`}>{onlyInstall && <Smartphone size={16} aria-hidden />} Instalar</button>}
      </div>
      {onlyInstall && (
        <button type="button" onClick={() => { setLater(true); try { localStorage.setItem(LATER, "1"); } catch { /* sin almacenamiento */ } }} aria-label="Ahora no" className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:text-ink"><X size={17} aria-hidden /></button>
      )}
    </div>
  );
}

/* ── Ayuda (bloqueados / iPhone / navegador sin avisos) ───────────────────────────── */

export function AdminPushHelp({ push }: { push: AdminPush }) {
  const { help, setHelp, state } = push;
  if (state === "ios-install") return <InstallGuide open={help} onClose={() => setHelp(false)} way="ios" />;
  return (
    <Dialog open={help} onClose={() => setHelp(false)} width={460} title={state === "unsupported" ? "Este navegador no permite avisos" : "Los avisos están bloqueados"}>
      <div className="space-y-3 text-sm leading-relaxed text-muted [&_strong]:text-ink">
        {state === "unsupported" ? (
          <p>Abre el panel en Chrome, Edge o Firefox (en la PC o en Android) para recibir avisos.</p>
        ) : isIOS() ? (
          <>
            <p>Los avisos de esta app están apagados en tu iPhone. Para permitirlos:</p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>Abre <strong>Configuración</strong> (o Ajustes) → <strong>Notificaciones</strong>.</li>
              <li>Busca <strong>KS Panel</strong> y enciende <strong>Permitir notificaciones</strong>.</li>
              <li>Vuelve aquí y toca <strong>Activar avisos</strong>.</li>
            </ol>
            <p className="text-[13px] text-subtle">Si no sale en la lista, borra el icono, agrégalo otra vez y elige «Permitir».</p>
          </>
        ) : (
          <>
            <p>Este navegador tiene los avisos bloqueados para la web. Para permitirlos:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><strong>PC:</strong> toca el candado junto a la dirección → <strong>Notificaciones</strong> → <strong>Permitir</strong>, y recarga la página.</li>
              <li><strong>Android (Chrome):</strong> ⋮ → Configuración → Configuración de sitios → Notificaciones → permite la web, y recarga.</li>
            </ul>
            <p>Luego toca la campana y <strong>Activar avisos</strong> otra vez.</p>
          </>
        )}
      </div>
    </Dialog>
  );
}
