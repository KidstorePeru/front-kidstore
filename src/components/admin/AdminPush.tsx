"use client";
// Avisos del panel en este dispositivo (dic 2026): pedidos nuevos, pagos por verificar, mensajes de
// clientes, accesos recibidos, problemas y reseñas. Llegan aunque el panel esté cerrado o el celular
// bloqueado (Android, PC; en iPhone, con el panel añadido a la pantalla de inicio).
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, BellRing, Loader2, Smartphone, X } from "lucide-react";
import { devicePushState, deviceLabel, subscribeDevice, type PushState } from "@/lib/push";

const FLAG = "kidstore_admin_push"; // este dispositivo activó los avisos del panel

type Server = { ready: boolean; publicKey: string | null; devices: number };
type Msg = { text: string; ok: boolean } | null;

async function post(action: "subscribe" | "unsubscribe" | "test", body: unknown) {
  try {
    const res = await fetch(`/api/admin-push/${action}`, {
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
  msg: Msg;
  help: boolean;
  setHelp: (v: boolean) => void;
  enable: () => Promise<void>;
  disable: () => Promise<void>;
  test: () => Promise<void>;
}

export function useAdminPush(): AdminPush {
  const [state, setState] = useState<PushState | "loading">("loading");
  const [server, setServer] = useState<Server | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [help, setHelp] = useState(false);
  const endpoint = useRef<string | null>(null);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const [dev, srv] = await Promise.all([
        devicePushState().catch(() => ({ state: "unsupported" as PushState, sub: null })),
        fetch("/api/admin-push", { cache: "no-store" }).then((r) => r.json()).catch(() => null),
      ]);
      if (!alive) return;
      const s: Server = srv?.success ? { ready: !!srv.ready, publicKey: srv.publicKey ?? null, devices: srv.devices ?? 0 } : { ready: false, publicKey: null, devices: 0 };
      setServer(s);
      const flagged = localStorage.getItem(FLAG) === "1";
      let st = dev.state;
      if (st === "on" && !flagged) st = "off";             // la suscripción es de "Mi pedido", no del panel
      if (st === "on" && dev.sub && s.ready) {
        // Se vuelve a registrar por si el servidor la olvidó (claves nuevas, limpieza…).
        endpoint.current = dev.sub.endpoint;
        const r = await post("subscribe", { subscription: dev.sub.toJSON(), label: deviceLabel() });
        if (!alive) return;
        if (r.ok && r.devices !== null) setServer({ ...s, devices: r.devices });
        if (!r.ok) st = "off";
      }
      if (st !== "on" && flagged && dev.state !== "on") localStorage.removeItem(FLAG);
      setState(st);
    })();
    return () => { alive = false; };
  }, []);

  const enable = useCallback(async () => {
    if (state === "denied" || state === "ios-install" || state === "unsupported") { setHelp(true); return; }
    if (!server?.ready || !server.publicKey) {
      setMsg({ text: "Los avisos aún no están configurados en el servidor (faltan las claves VAPID).", ok: false });
      return;
    }
    setBusy(true); setMsg(null);
    try {
      const sub = await subscribeDevice(server.publicKey);
      const r = await post("subscribe", { subscription: sub.toJSON(), label: deviceLabel() });
      if (!r.ok) throw new Error(r.error || "No se pudieron activar los avisos.");
      localStorage.setItem(FLAG, "1");
      endpoint.current = sub.endpoint;
      setServer((s) => (s ? { ...s, devices: r.devices ?? s.devices } : s));
      setState("on");
      const t = await post("test", { endpoint: sub.endpoint });
      setMsg({ text: t.ok ? "¡Listo! Te enviamos un aviso de prueba." : "Avisos activados.", ok: true });
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (m === "denied") { setState("denied"); setHelp(true); }
      else if (m === "dismissed") setMsg({ text: "No se activaron: elige «Permitir» cuando el navegador pregunte.", ok: false });
      else setMsg({ text: m || "No se pudieron activar los avisos.", ok: false });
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
    setMsg({ text: "Avisos desactivados en este dispositivo.", ok: true });
  }, []);

  const test = useCallback(async () => {
    setBusy(true);
    const r = await post("test", { endpoint: endpoint.current });
    setBusy(false);
    setMsg(r.ok ? { text: "Aviso de prueba enviado: debería llegarte en unos segundos.", ok: true }
                : { text: r.error || "No se pudo enviar el aviso de prueba.", ok: false });
  }, []);

  return { state, server, busy, msg, help, setHelp, enable, disable, test };
}

/* ── Botón de la cabecera ─────────────────────────────────────────────── */

export function AdminPushButton({ push }: { push: AdminPush }) {
  const [open, setOpen] = useState(false);
  const { state, server, busy } = push;
  if (state === "loading") return null;
  const pill = "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all hover:opacity-80 disabled:opacity-60";

  if (state === "on") {
    return (
      <div className="relative">
        <button onClick={() => setOpen((v) => !v)} className={pill} aria-expanded={open}
          style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#22C55E" }}>
          <BellRing size={12} /> <span className="hidden sm:inline">Avisos activos</span>
        </button>
        {open && (
          <div className="absolute right-0 top-full mt-2 w-64 rounded-xl p-3 z-50 space-y-2 text-[12px] shadow-2xl"
            style={{ background: "#16161f", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.75)" }}>
            <p>Te llegan avisos aquí aunque el panel esté cerrado.{server ? ` Activos en ${server.devices} ${server.devices === 1 ? "dispositivo" : "dispositivos"} del equipo.` : ""}</p>
            <button disabled={busy} onClick={() => { setOpen(false); push.test(); }}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg font-semibold disabled:opacity-50"
              style={{ background: "rgba(255,255,255,0.06)", color: "#fff" }}>
              <Bell size={13} /> Enviar aviso de prueba
            </button>
            <button disabled={busy} onClick={() => { setOpen(false); push.disable(); }}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg font-semibold disabled:opacity-50"
              style={{ color: "#F87171" }}>
              <BellOff size={13} /> Desactivar en este dispositivo
            </button>
          </div>
        )}
      </div>
    );
  }
  if (state === "unsupported") {
    return (
      <span className={`${pill} hidden sm:flex`} title="Este navegador no permite avisos. Usa Chrome, Edge o Firefox."
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.55)" }}>
        <BellOff size={12} /> Sin avisos
      </span>
    );
  }
  const denied = state === "denied";
  return (
    <button onClick={push.enable} disabled={busy} className={pill}
      style={denied ? { background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", color: "#F87171" }
                    : { background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)", color: "#F59E0B" }}>
      {busy ? <Loader2 size={12} className="animate-spin" /> : denied ? <BellOff size={12} /> : <Bell size={12} />}
      <span className="hidden sm:inline">{denied ? "Avisos bloqueados" : "Activar avisos"}</span>
    </button>
  );
}

/* ── Tarjeta del Inicio (si este dispositivo aún no tiene avisos) ──────── */

export function AdminPushBanner({ push }: { push: AdminPush }) {
  const { state, server, busy } = push;
  if (state === "loading" || state === "on" || state === "unsupported") return null;
  return (
    <div className="mb-5 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3"
      style={{ background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.25)" }}>
      <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(245,158,11,0.15)", color: "#F59E0B" }}>
        <Bell size={18} />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-bold text-white">Activa los avisos en este dispositivo</p>
        <p className="text-[12px] leading-snug" style={{ color: "rgba(255,255,255,0.7)" }}>
          Te avisamos al instante de pedidos nuevos, pagos por verificar y mensajes de clientes, aunque tengas el panel cerrado o el celular bloqueado.
          {server && server.devices > 0 ? ` Ya los tienen ${server.devices} ${server.devices === 1 ? "dispositivo" : "dispositivos"} del equipo.` : ""}
        </p>
      </div>
      <button onClick={push.enable} disabled={busy}
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-60 flex-shrink-0"
        style={{ background: "#F59E0B", color: "#1a1204" }}>
        {busy ? <Loader2 size={14} className="animate-spin" /> : state === "ios-install" ? <Smartphone size={14} /> : <Bell size={14} />}
        {state === "denied" ? "Cómo desbloquearlos" : state === "ios-install" ? "Cómo activarlos en iPhone" : "Activar avisos"}
      </button>
    </div>
  );
}

/* ── Ayuda (bloqueados / iPhone) y mensajes ───────────────────────────── */

export function AdminPushHelp({ push }: { push: AdminPush }) {
  const { help, setHelp, state, msg } = push;
  return (
    <>
      {msg && (
        <p role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[95] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg max-w-[92vw] text-center"
          style={{ color: msg.ok ? "#06210f" : "#fff", background: msg.ok ? "#22C55E" : "#DC2626" }}>
          {msg.text}
        </p>
      )}
      {help && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: "rgba(0,0,0,0.7)" }}
          onClick={() => setHelp(false)} role="dialog" aria-label="Cómo activar los avisos">
          <div className="w-full max-w-md rounded-2xl p-5 space-y-3 text-[13px] leading-relaxed" onClick={(e) => e.stopPropagation()}
            style={{ background: "#16161f", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.8)" }}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[15px] font-bold text-white">
                {state === "ios-install" ? "Avisos en iPhone" : state === "unsupported" ? "Este navegador no permite avisos" : "Los avisos están bloqueados"}
              </p>
              <button onClick={() => setHelp(false)} aria-label="Cerrar" style={{ color: "rgba(255,255,255,0.6)" }}><X size={18} /></button>
            </div>
            {state === "ios-install" ? (
              <ol className="list-decimal pl-5 space-y-1">
                <li>Abre el panel en <strong className="text-white">Safari</strong>.</li>
                <li>Toca <strong className="text-white">Compartir</strong> (el cuadro con la flecha) → <strong className="text-white">Añadir a pantalla de inicio</strong>.</li>
                <li>Abre el panel desde el nuevo ícono <strong className="text-white">KS Panel</strong>, inicia sesión y toca <strong className="text-white">Activar avisos</strong>.</li>
                <li className="list-none -ml-5 text-[12px]" style={{ color: "rgba(255,255,255,0.6)" }}>Necesitas iOS 16.4 o más nuevo.</li>
              </ol>
            ) : state === "unsupported" ? (
              <p>Abre el panel en Chrome, Edge o Firefox (en la PC o en Android) para recibir avisos.</p>
            ) : (
              <>
                <p>Este navegador tiene los avisos bloqueados para la web. Para permitirlos:</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong className="text-white">PC:</strong> toca el candado 🔒 junto a la dirección → <strong className="text-white">Notificaciones</strong> → <strong className="text-white">Permitir</strong>, y recarga la página.</li>
                  <li><strong className="text-white">Android (Chrome):</strong> ⋮ → Configuración → Configuración de sitios → Notificaciones → permite la web, y recarga.</li>
                </ul>
                <p>Luego toca <strong className="text-white">Activar avisos</strong> otra vez.</p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
