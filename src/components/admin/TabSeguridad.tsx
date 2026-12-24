"use client";
// Panel → Seguridad: verificación en dos pasos, equipos que reciben avisos y últimos movimientos. Aquí no se guarda ni se
// envía ninguna clave: la del segundo paso se crea en este navegador y el dueño la copia en Railway.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  BellRing, BookMarked, CheckCircle2, CircleAlert, Clock, Copy, Eye, KeyRound, LogIn, MessageCircle, Monitor, PackageCheck, RefreshCw,
  Settings2, ShieldAlert, ShieldCheck, Smartphone, Star, Trash2, TriangleAlert, UserRound, Zap, type LucideIcon,
} from "lucide-react";
import { auditText, deviceTitle, type AuditEntry, type AuditKind } from "@/lib/auditText";
import { chatDay, isNewDay } from "@/lib/orderChat";
import { deviceLabel, devicePushState } from "@/lib/push";
import { qrMatrix, qrPath } from "@/lib/qr";
import { timeoutSignal } from "@/lib/timeoutSignal";
import { tone, toneBox, type Tone } from "@/lib/tones";
import { canTestCode, inGroups, newTotpSecret, otpauthUrl, testCode } from "@/lib/totpSetup";

interface Status {
  totp: "off" | "on" | "bad"; trusted: boolean; oldVars: "none" | "left" | "used";
  session: { since: number; idleUntil: number; until: number }; fails: number; failsMinutes: number;
}
/** `current`: es el equipo desde el que se mira. `seenAt`: la última vez que abrió el panel. Un servidor anterior no los manda. */
interface Device { id: number; label?: string | null; createdAt?: string | null; seenAt?: string | null; lastOkAt?: string | null; current?: boolean }
/** "old": el servidor de la tienda aún no tiene esa ruta (versión anterior). */
type Load<T> = { state: "loading" } | { state: "error"; text: string } | { state: "old" } | { state: "ok"; data: T };

/** Hora de Lima. El «a. m.» no se separa de su hora al partir la línea. */
const lima = (t: string | number, o: Intl.DateTimeFormatOptions) =>
  new Date(t).toLocaleString("es-PE", { timeZone: "America/Lima", ...o }).replace(/(\d)\s([ap])\.\s?m\./, "$1\u00a0$2.\u00a0m.");
const dateTime = (t: string | number) => lima(t, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const time = (t: string | number) => lima(t, { hour: "numeric", minute: "2-digit" });
/** «hoy, 2:08 a. m.», «lun. 21 dic., 9:15 p. m.» */
const when = (iso: string) => `${chatDay(iso).replace(/^(Hoy|Ayer)$/, (d) => d.toLowerCase())}, ${time(iso)}`;

async function call<T>(url: string, init?: RequestInit): Promise<Load<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init, signal: timeoutSignal(20_000) });
    if (res.status === 401) {
      window.location.replace(`/admin/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return { state: "loading" };
    }
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success !== false && json) return { state: "ok", data: json as T };
    if (res.status === 404 && !json?.code) return { state: "old" };
    return { state: "error", text: json?.error || "No se pudo cargar." };
  } catch {
    return { state: "error", text: "No se pudo conectar. Revisa tu internet." };
  }
}

export default function TabSeguridad() {
  const [status, setStatus] = useState<Load<Status>>({ state: "loading" });
  const [changes, setChanges] = useState(0); // equipos quitados aquí: la lista de movimientos se vuelve a pedir
  const load = useCallback(async () => setStatus(await call<Status>("/api/admin-security")), []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <Summary status={status} onRetry={load} />
      {status.state === "ok" && status.data.oldVars !== "none" && <OldVars used={status.data.oldVars === "used"} />}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* En el celular, una sola columna en otro orden: los equipos van antes que la lista larga de movimientos. */}
        <div className="contents xl:flex xl:flex-col xl:gap-5">
          <TwoSteps status={status} />
          <Movements changes={changes} />
        </div>
        <div className="contents xl:flex xl:flex-col xl:gap-5">
          <Devices onChange={() => setChanges((n) => n + 1)} />
          <Tips />
        </div>
      </div>
    </div>
  );
}

/* ── Piezas ─────────────────────────────────────────────────────────────── */

function Card({ title, text, side, order, children }: { title: string; text?: string; side?: ReactNode; order: string; children: ReactNode }) {
  return (
    <section className={`panel min-w-0 p-5 sm:p-6 ${order}`}>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="min-w-0 text-lg font-bold leading-snug text-ink">{title}</h2>
        {side && <div className="flex-shrink-0">{side}</div>}
      </div>
      {text && <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{text}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const Skeleton = ({ rows = 3 }: { rows?: number }) => (
  <div aria-hidden className="space-y-4">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-3">
        <span className="h-10 w-10 flex-shrink-0 animate-pulse rounded-xl bg-sunken" />
        <span className="flex-1 space-y-2">
          <span className="block h-3.5 w-3/4 animate-pulse rounded bg-sunken" />
          <span className="block h-3 w-1/3 animate-pulse rounded bg-sunken" />
        </span>
      </div>
    ))}
  </div>
);

function Failed({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm" style={toneBox("danger")}>
      <span className="font-semibold">{text}</span>
      <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm max-sm:min-h-11"><RefreshCw size={15} aria-hidden /> Reintentar</button>
    </div>
  );
}

const Note = ({ children, icon: Icon = Clock }: { children: ReactNode; icon?: LucideIcon }) => (
  <p className="flex items-start gap-2.5 text-sm leading-relaxed text-muted"><Icon size={17} className="mt-0.5 flex-shrink-0 text-subtle" aria-hidden /><span>{children}</span></p>
);
const NEEDS_UPDATE = "Se verá aquí cuando el servidor de la tienda tenga la versión nueva.";

const Var = ({ children }: { children: ReactNode }) => <code className="whitespace-nowrap rounded-md bg-sunken px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-ink">{children}</code>;

function CopyButton({ text, label, className = "btn btn-secondary btn-sm whitespace-nowrap max-sm:min-h-11 max-sm:flex-1 max-sm:px-2" }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<"" | "ok" | "bad">("");
  useEffect(() => { if (!state) return; const t = setTimeout(() => setState(""), 2500); return () => clearTimeout(t); }, [state]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState("ok"); } catch { setState("bad"); }
  };
  return (
    <button type="button" className={className} aria-live="polite" onClick={() => void copy()}>
      {state === "ok" ? <CheckCircle2 size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      {state === "ok" ? "Copiado" : state === "bad" ? "Cópialo a mano" : label}
    </button>
  );
}

/* ── Resumen ────────────────────────────────────────────────────────────── */

function Summary({ status, onRetry }: { status: Load<Status>; onRetry: () => void }) {
  if (status.state === "error") return <Failed text={status.text} onRetry={onRetry} />;
  if (status.state !== "ok") return <div className="panel p-5 sm:p-6"><Skeleton rows={1} /></div>;
  const { totp, trusted, fails, failsMinutes, session } = status.data;
  const cells: { Icon: LucideIcon; t: Tone; label: string; value: string; text: string }[] = [
    totp === "on"
      ? { Icon: ShieldCheck, t: "ok", label: "Verificación en dos pasos", value: "Activa", text: trusted ? "En este equipo ya no se pide el código." : "Se pide un código al entrar." }
      : { Icon: ShieldAlert, t: "warn", label: "Verificación en dos pasos", value: "Apagada", text: "Ahora se entra solo con la contraseña." },
    fails > 0
      ? { Icon: TriangleAlert, t: fails >= 5 ? "danger" : "warn", label: `Fallos al entrar (últimos ${failsMinutes} min)`, value: String(fails), text: "Si no fuiste tú, cambia la contraseña." }
      : { Icon: LogIn, t: "ok", label: `Fallos al entrar (últimos ${failsMinutes} min)`, value: "Ninguno", text: "Todo tranquilo por ahora." },
    { Icon: Clock, t: "primary", label: "Tu sesión", value: `Desde ${dateTime(session.since)}`, text: "Se cierra sola tras 12 horas sin usar el panel." },
  ];
  return (
    <div className="panel grid divide-y divide-line-soft md:grid-cols-3 md:divide-x md:divide-y-0">
      {cells.map(({ Icon, t, label, value, text }) => (
        <div key={label} className="flex items-start gap-3.5 p-5">
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl" style={tone(t)}><Icon size={20} aria-hidden /></span>
          <div className="min-w-0">
            <p className="text-[13px] text-subtle">{label}</p>
            <p className="mt-0.5 text-base font-bold text-ink">{value}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-muted">{text}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function OldVars({ used }: { used: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl px-5 py-4 text-sm leading-relaxed" style={toneBox(used ? "warn" : "info")}>
      <TriangleAlert size={19} className="mt-0.5 flex-shrink-0" aria-hidden />
      <div className="text-ink">
        <p className="font-bold">{used ? "Falta un cambio en Railway" : "Ya puedes borrar dos variables antiguas"}</p>
        {used ? (
          <p className="mt-1">
            Tu correo y tu contraseña del panel siguen en variables antiguas, con un nombre que podría acabar publicado. En Railway, en el servicio de la web,
            crea <Var>ADMIN_EMAIL</Var> y <Var>ADMIN_PASSWORD</Var>. Comprueba que entras bien y, después, borra las antiguas (<Var>NEXT_PUBLIC_ADMIN_EMAIL</Var> y <Var>NEXT_PUBLIC_ADMIN_PASS</Var>).
          </p>
        ) : (
          <p className="mt-1">Tu acceso ya usa las nuevas. En Railway, en el servicio de la web, borra <Var>NEXT_PUBLIC_ADMIN_EMAIL</Var> y <Var>NEXT_PUBLIC_ADMIN_PASS</Var>.</p>
        )}
      </div>
    </div>
  );
}

/* ── Verificación en dos pasos ──────────────────────────────────────────── */

function TwoSteps({ status }: { status: Load<Status> }) {
  const [open, setOpen] = useState(false);
  const on = status.state === "ok" && status.data.totp === "on";
  const ready = status.state === "ok";
  return (
    <Card title="Verificación en dos pasos" order="order-1"
      text="Además de tu contraseña, el panel pide un código de 6 cifras que solo sale en tu celular. Aunque alguien adivine o robe tu contraseña, no entra."
      side={ready && <span className="pill" style={tone(on ? "ok" : "warn")}>{on ? <ShieldCheck size={14} aria-hidden /> : <ShieldAlert size={14} aria-hidden />}{on ? "Activa" : "Apagada"}</span>}>
      {status.state === "loading" && <Skeleton rows={1} />}
      {(status.state === "error" || status.state === "old") && <Note icon={CircleAlert}>Ahora no se puede saber si está activa. Vuelve a intentarlo arriba.</Note>}
      {ready && (
        <div className="space-y-5">
          {on && (
            <div className="space-y-3">
              <Note icon={Smartphone}><strong className="text-ink">Si pierdes el celular:</strong> en Railway, en el servicio de la web, abre <strong className="text-ink">Variables</strong> y borra <Var>ADMIN_TOTP_SECRET</Var>. Cuando reinicie, entras solo con tu contraseña y puedes activarla otra vez.</Note>
              <Note icon={KeyRound}><strong className="text-ink">Si cambias de celular:</strong> crea una clave nueva aquí y reemplaza la de Railway.</Note>
            </div>
          )}
          {open
            ? <Setup replacing={on} onClose={() => setOpen(false)} />
            : <button type="button" onClick={() => setOpen(true)} className={`btn ${on ? "btn-secondary" : "btn-primary"} w-full sm:w-auto`}><KeyRound size={18} aria-hidden /> {on ? "Crear una clave nueva" : "Activarla ahora"}</button>}
        </div>
      )}
    </Card>
  );
}

function StepItem({ n, title, done, last, children }: { n: number; title: string; done?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <li className="relative flex gap-4 pb-7 last:pb-0">
      {!last && <span aria-hidden className="absolute bottom-0 left-[15px] top-9 w-px bg-line" />}
      <span className={`relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? "" : "bg-primary-soft text-primary"}`} style={done ? tone("ok") : undefined}>
        {done ? <CheckCircle2 size={18} aria-label="Hecho" /> : n}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <h3 className="text-[15px] font-bold text-ink">{title}</h3>
        <div className="mt-2 text-sm leading-relaxed text-muted">{children}</div>
      </div>
    </li>
  );
}

function Setup({ replacing, onClose }: { replacing: boolean; onClose: () => void }) {
  const [secret, setSecret] = useState(newTotpSecret);
  const [test, setTest] = useState<{ state: "idle" | "busy" | "ok" | "bad"; text?: string }>({ state: "idle" });
  const top = useRef<HTMLDivElement>(null);
  const qr = useMemo(() => { const m = qrMatrix(otpauthUrl(secret)); return { size: m.length, d: qrPath(m) }; }, [secret]);
  useEffect(() => { top.current?.focus({ preventScroll: true }); }, []);
  const ok = test.state === "ok";

  async function check(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\D/g, "");
    if (code.length !== 6) { setTest({ state: "bad", text: "El código tiene 6 cifras." }); return; }
    if (!canTestCode()) { setTest({ state: "bad", text: "Este navegador no puede probarlo aquí. Abre el panel con https:// y prueba otra vez." }); return; }
    setTest({ state: "busy" });
    const r = await testCode(secret, code).catch(() => "wrong" as const);
    setTest(r === "ok" ? { state: "ok" } : { state: "bad", text: r === "clock"
      ? "El reloj de tu celular está adelantado o atrasado. Ponlo en hora automática y prueba con el código nuevo."
      : "Ese código no corresponde a esta clave. Mira que sea el de «KidStore» y prueba con el que sale ahora." });
  }
  const another = () => { setSecret(newTotpSecret()); setTest({ state: "idle" }); };

  return (
    <div ref={top} tabIndex={-1} className="border-t border-line-soft pt-6">
      <ol>
        <StepItem n={1} title="Instala una app de códigos en tu celular">
          Sirve cualquiera: <strong className="text-ink">Google Authenticator</strong>, Microsoft Authenticator o Authy. Son gratis.
        </StepItem>

        <StepItem n={2} title="Agrega KidStore a la app">
          <div className="flex flex-col gap-5 sm:flex-row">
            <div className="hidden flex-shrink-0 sm:block">
              <svg viewBox={`-3 -3 ${qr.size + 6} ${qr.size + 6}`} width={188} height={188} role="img" aria-label="Código QR para la app de códigos" shapeRendering="crispEdges"
                className="rounded-xl border border-line" style={{ background: "#fff" }}><path d={qr.d} fill="#000" /></svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="hidden sm:block">En la app, toca <strong className="text-ink">+</strong> y escanea este código. ¿No puedes escanear? Escribe la clave a mano (tipo: basada en hora).</p>
              <p className="sm:hidden">Si estás en el mismo celular, toca el botón. Si no, copia la clave o escríbela a mano (tipo: basada en hora).</p>
              <a href={otpauthUrl(secret)} className="btn btn-soft mt-3 w-full sm:hidden"><Smartphone size={18} aria-hidden /> Abrir en mi app de códigos</a>
              <p aria-label="Clave" className="mt-3 grid max-w-xs grid-cols-4 gap-x-3 gap-y-1.5 rounded-xl bg-sunken px-4 py-3 font-mono text-base font-semibold tracking-wider text-ink">
                {inGroups(secret).map((g, i) => <span key={i}>{g}</span>)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton text={secret} label="Copiar clave" />
                <button type="button" onClick={another} className="btn btn-ghost btn-sm whitespace-nowrap max-sm:min-h-11 max-sm:flex-1 max-sm:px-2"><RefreshCw size={15} aria-hidden /> Crear otra</button>
              </div>
            </div>
          </div>
          <p className="mt-3 text-[13px] text-subtle">Esta clave solo está en esta pantalla: no se guarda ni se envía. Termina los pasos sin salir de aquí y no se la des a nadie.</p>
        </StepItem>

        <StepItem n={3} title="Prueba que funciona" done={ok}>
          <form onSubmit={check} className="max-w-sm">
            <label htmlFor="totp-test" className="field-label">Código que muestra la app ahora</label>
            <div className="flex gap-2">
              <input id="totp-test" key={secret} name="code" inputMode="numeric" autoComplete="off" maxLength={7} placeholder="000000"
                onInput={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6); if (test.state === "bad") setTest({ state: "idle" }); }}
                aria-invalid={test.state === "bad" || undefined} aria-describedby={test.state === "bad" ? "totp-test-msg" : undefined}
                className="field text-center text-lg font-bold tabular-nums tracking-[0.25em]" />
              <button type="submit" disabled={test.state === "busy"} className="btn btn-secondary flex-shrink-0">Probar</button>
            </div>
          </form>
          <div aria-live="polite">
            {test.state === "bad" && <p id="totp-test-msg" role="alert" className="field-error flex items-start gap-1.5"><CircleAlert size={16} className="mt-0.5 flex-shrink-0" aria-hidden /> {test.text}</p>}
            {ok && <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-ok"><CheckCircle2 size={17} aria-hidden /> Funciona. Ya puedes guardarla.</p>}
          </div>
        </StepItem>

        <StepItem n={4} title={replacing ? "Reemplaza la clave en Railway" : "Guárdala en Railway"} last>
          {!ok ? <p>Primero prueba el código del paso 3: así no te quedas fuera del panel.</p> : (
            <>
              <ol className="list-decimal space-y-1.5 pl-5 marker:font-bold marker:text-subtle">
                <li>Entra a Railway y abre el servicio de la web (no el de la base de datos).</li>
                <li>En <strong className="text-ink">Variables</strong>, {replacing ? <>edita <Var>ADMIN_TOTP_SECRET</Var> y pega la clave nueva.</> : <>crea una llamada <Var>ADMIN_TOTP_SECRET</Var> y pega la clave como valor.</>}</li>
                <li>Guarda y publica el cambio. Se cerrarán todas las sesiones y, al entrar, te pedirá el código.</li>
              </ol>
              <div className="mt-4 flex flex-wrap gap-2">
                <CopyButton text="ADMIN_TOTP_SECRET" label="Copiar nombre" />
                <CopyButton text={secret} label="Copiar clave" className="btn btn-primary btn-sm whitespace-nowrap max-sm:min-h-11 max-sm:flex-1 max-sm:px-2" />
              </div>
            </>
          )}
        </StepItem>
      </ol>
      <button type="button" onClick={onClose} className="btn btn-ghost btn-sm mt-4 -ml-3 max-sm:min-h-11">{ok ? "Cerrar la guía" : "Ahora no"}</button>
    </div>
  );
}

/* ── Equipos que reciben avisos ─────────────────────────────────────────── */

/** Suscripción de ESTE navegador, si recibe los avisos del panel (la marca la pone components/admin/AdminPush.tsx). */
const FLAG = "kidstore_admin_push";
async function mySubscription(): Promise<PushSubscription | null> {
  try { return localStorage.getItem(FLAG) === "1" ? (await devicePushState()).sub : null; } catch { return null; }
}
/** Huella de esa suscripción: el servidor señala este equipo sin que su dirección de avisos salga de aquí. */
async function printOf(sub: PushSubscription | null): Promise<string> {
  if (!sub) return "";
  try {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(sub.endpoint));
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch { return ""; }
}

function Confirm({ text, yes, no, busy, onYes, onNo }: { text: string; yes: string; no: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  return (
    <div className="mt-3 rounded-xl bg-sunken p-3">
      <p className="text-[13px] leading-snug text-muted">{text}</p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button type="button" autoFocus disabled={busy} onClick={onNo} className="btn btn-secondary btn-sm min-h-11">{no}</button>
        <button type="button" disabled={busy} onClick={onYes} className="btn btn-danger btn-sm min-h-11">{busy ? "Quitando…" : yes}</button>
      </div>
    </div>
  );
}

function Devices({ onChange }: { onChange: () => void }) {
  const [list, setList] = useState<Load<{ devices: Device[] }>>({ state: "loading" });
  const [count, setCount] = useState<number | null>(null);
  const [mine, setMine] = useState<PushSubscription | null>(null);
  const [asking, setAsking] = useState<number | "all" | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const sub = await mySubscription(), me = await printOf(sub);
    const r = await call<{ devices: Device[] }>(`/api/admin-push/devices${me ? `?me=${me}` : ""}`);
    setMine(sub);
    if (r.state === "old") { const n = await call<{ devices: number }>("/api/admin-push"); setCount(n.state === "ok" ? n.data.devices : null); }
    setList(r.state === "ok" && !Array.isArray(r.data.devices) ? { state: "old" } : r);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
  useEffect(() => { void load(); }, [load]);

  async function remove(d: Device) {
    setBusy(true); setMsg(null);
    const r = await call(`/api/admin-push/devices/${d.id}`, { method: "DELETE" });
    setBusy(false); setAsking(null);
    if (r.state === "ok" || r.state === "old") { // 404: ya no estaba
      setList((l) => (l.state === "ok" ? { state: "ok", data: { devices: l.data.devices.filter((x) => x.id !== d.id) } } : l));
      if (d.current) { try { localStorage.removeItem(FLAG); } catch { /* sin almacenamiento */ } } // si no, al recargar el panel se apunta otra vez
      setMsg({ ok: true, text: d.current ? "Este equipo ya no recibirá avisos. Los activas otra vez con la campana." : `${deviceTitle(d.label)} ya no recibirá avisos.` });
      onChange();
    } else if (r.state === "error") setMsg({ ok: false, text: r.text });
  }

  /** Se quitan todos de una vez y este se vuelve a apuntar. */
  async function removeAll() {
    setBusy(true); setMsg(null);
    const r = await call("/api/admin-push/devices/all", { method: "DELETE" });
    const done = r.state === "ok";
    const back = !done || !mine ? null : await call("/api/admin-push/subscribe", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: mine.toJSON(), label: deviceLabel() }),
    });
    await load();
    if (done) onChange();
    setBusy(false); setAsking(null);
    setMsg(!done ? { ok: false, text: r.state === "error" ? r.text : "No se pudieron quitar. Inténtalo de nuevo." }
      : !back ? { ok: true, text: "Listo: ningún equipo recibe avisos." }
      : back.state === "ok" ? { ok: true, text: "Listo: solo este equipo recibe avisos." }
      : { ok: false, text: "Se quitaron todos, pero este no se pudo volver a activar. Recarga el panel y revisa la campana." });
  }
  const many = list.state === "ok" && list.data.devices.length > 1;

  return (
    <Card title="Equipos que reciben avisos" order="order-2" text="Aquí llegan los pedidos, los pagos y los mensajes de los clientes. Quita los que no reconozcas o ya no uses.">
      {list.state === "loading" && <Skeleton rows={2} />}
      {list.state === "error" && <Failed text={list.text} onRetry={() => { setList({ state: "loading" }); void load(); }} />}
      {list.state === "old" && <Note>{count !== null && <strong className="text-ink">{count === 0 ? "Ningún equipo tiene los avisos activos. " : `${count === 1 ? "Un equipo tiene" : `${count} equipos tienen`} los avisos activos. `}</strong>}La lista con sus nombres se verá aquí cuando el servidor de la tienda tenga la versión nueva.</Note>}
      {list.state === "ok" && (list.data.devices.length === 0
        ? <Note icon={BellRing}>Ningún equipo tiene los avisos activos. Se activan con la campana de arriba, en cada celular o computadora.</Note>
        : (
          <ul className="divide-y divide-line-soft">
            {list.data.devices.map((d) => {
              const title = deviceTitle(d.label), Icon = /iPhone|iPad|Android/.test(title) ? Smartphone : Monitor;
              return (
                <li key={d.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Icon size={19} aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold text-ink"><span className="min-w-0 truncate">{title}</span>{d.current && <span className="pill" style={tone("ok")}>Este equipo</span>}</p>
                      <p className="text-[13px] leading-snug text-muted">{d.lastOkAt ? `Último aviso ${when(d.lastOkAt)}` : "Aún sin avisos"}</p>
                      {(d.seenAt ?? d.createdAt) && <p className="text-[13px] leading-snug text-subtle">Usó el panel {when((d.seenAt ?? d.createdAt)!)}</p>}
                    </div>
                    {asking !== d.id && <button type="button" onClick={() => { setAsking(d.id); setMsg(null); }} aria-label={`Quitar ${title}`} className="btn btn-ghost btn-sm min-h-11"><Trash2 size={16} aria-hidden /> Quitar</button>}
                  </div>
                  {asking === d.id && <Confirm busy={busy} yes="Sí, quitar" no="No, dejarlo" onYes={() => void remove(d)} onNo={() => setAsking(null)}
                    text={d.current ? "Es el equipo que estás usando: dejará de recibir avisos de pedidos, pagos y mensajes." : "Dejará de recibir avisos al momento. Si alguien sigue dentro del panel en ese equipo, volverá a la lista: para sacarlo, cambia antes la contraseña."} />}
                </li>
              );
            })}
          </ul>
        ))}
      {many && (asking === "all"
        ? <Confirm busy={busy} yes={mine ? "Sí, dejar solo este" : "Sí, quitar todos"} no="No, dejarlos" onYes={() => void removeAll()} onNo={() => setAsking(null)}
            text={mine ? "Los demás equipos dejarán de recibir avisos al momento. En este seguirán llegando." : "Nadie recibirá avisos de pedidos, pagos ni mensajes hasta que los actives otra vez con la campana."} />
        : <button type="button" onClick={() => { setAsking("all"); setMsg(null); }} className="btn btn-secondary mt-4 w-full"><Trash2 size={16} aria-hidden /> {mine ? "Quitar todos menos este" : "Quitar todos"}</button>)}
      <div aria-live="polite">{msg && <p className={`mt-3 text-sm font-semibold ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.text}</p>}</div>
    </Card>
  );
}

/* ── Últimos movimientos ────────────────────────────────────────────────── */

const KIND: Record<AuditKind, { Icon: LucideIcon; t: Tone }> = {
  access: { Icon: Eye, t: "violet" }, alert: { Icon: ShieldAlert, t: "danger" }, order: { Icon: PackageCheck, t: "info" }, chat: { Icon: MessageCircle, t: "info" },
  auto: { Icon: Zap, t: "warn" }, review: { Icon: Star, t: "warn" }, complaint: { Icon: BookMarked, t: "pink" }, device: { Icon: BellRing, t: "primary" }, account: { Icon: UserRound, t: "warn" }, settings: { Icon: Settings2, t: "gray" },
};
const PAGE = 15;

function Movements({ changes }: { changes: number }) {
  const [list, setList] = useState<Load<{ entries: AuditEntry[]; hasMore: boolean }>>({ state: "loading" });
  const [more, setMore] = useState<"" | "busy" | "bad">("");

  const load = useCallback(async () => {
    const r = await call<{ entries: AuditEntry[]; hasMore: boolean }>(`/api/admin-audit?limit=${PAGE}`);
    setList(r.state === "ok" && !Array.isArray(r.data.entries) ? { state: "old" } : r);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
  useEffect(() => { void load(); }, [load, changes]);

  async function next() {
    if (list.state !== "ok" || more === "busy") return;
    setMore("busy");
    const last = list.data.entries[list.data.entries.length - 1];
    const r = await call<{ entries: AuditEntry[]; hasMore: boolean }>(`/api/admin-audit?limit=${PAGE}&before=${last.id}`);
    if (r.state !== "ok") { setMore("bad"); return; }
    setMore("");
    // Si mientras tanto se recargó la lista, esta página ya no sigue a la última: se descarta.
    setList((l) => (l.state === "ok" && l.data.entries.at(-1)?.id === last.id ? { state: "ok", data: { entries: [...l.data.entries, ...r.data.entries], hasMore: r.data.hasMore } } : l));
  }

  const entries = list.state === "ok" ? list.data.entries : [];
  return (
    <Card title="Últimos movimientos" order="order-3" text="Lo que se hizo en el panel, del más nuevo al más antiguo. Hora de Perú."
      side={list.state === "ok" && <button type="button" onClick={() => void load()} className="btn btn-ghost btn-sm -mr-3 max-sm:min-h-11"><RefreshCw size={15} aria-hidden /> Actualizar</button>}>
      {list.state === "loading" && <Skeleton rows={4} />}
      {list.state === "error" && <Failed text={list.text} onRetry={() => { setList({ state: "loading" }); void load(); }} />}
      {list.state === "old" && <Note>{NEEDS_UPDATE}</Note>}
      {list.state === "ok" && entries.length === 0 && <Note>Todavía no hay movimientos.</Note>}
      {entries.length > 0 && (
        <ul>
          {entries.map((e, i) => {
            const { kind, text, note } = auditText(e), { Icon, t } = KIND[kind];
            return (
              <li key={e.id}>
                {isNewDay(entries[i - 1]?.at, e.at) && <p className={`text-[13px] font-bold text-subtle first-letter:uppercase ${i ? "mt-5" : ""}`}>{chatDay(e.at)}</p>}
                <div className="flex items-start gap-3 py-2.5">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg" style={tone(t)}><Icon size={17} aria-hidden /></span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <p className="break-words text-sm leading-snug text-ink">{text}</p>
                    {note && <p className="mt-0.5 break-words text-[13px] text-subtle">{note}</p>}
                  </div>
                  <time dateTime={e.at} className="flex-shrink-0 pt-0.5 text-[13px] tabular-nums text-subtle">{time(e.at)}</time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.state === "ok" && list.data.hasMore && (
        <button type="button" onClick={() => void next()} disabled={more === "busy"} className="btn btn-secondary mt-4 w-full">
          {more === "busy" ? "Cargando…" : more === "bad" ? "No se pudo cargar. Reintentar" : "Ver más"}
        </button>
      )}
    </Card>
  );
}

/* ── Consejos ───────────────────────────────────────────────────────────── */

const TIPS: { title: string; text: ReactNode }[] = [
  { title: "Una contraseña solo para el panel", text: "Larga (14 letras o más) y que no uses en ningún otro sitio." },
  { title: "Protege también Railway y tu correo", text: "Activa ahí la verificación en dos pasos: quien entre a esas cuentas puede cambiar tu contraseña del panel." },
  { title: "¿Alguien dejó el equipo?", text: <>Cambia <Var>ADMIN_PASSWORD</Var> en Railway: se cierran todas las sesiones. Luego quita aquí sus equipos.</> },
  { title: "Mira la dirección antes de escribir tu clave", text: <>El panel solo está en <strong className="text-ink">kidstoreperu.com/admin</strong>. Nadie de la web te pedirá la contraseña ni el código por chat o correo.</> },
];

function Tips() {
  return (
    <Card title="Para estar más seguro" order="order-4">
      <ul className="space-y-4">
        {TIPS.map((t) => (
          <li key={t.title} className="flex items-start gap-3">
            <ShieldCheck size={19} className="mt-0.5 flex-shrink-0 text-ok" aria-hidden />
            <div className="min-w-0"><p className="text-sm font-bold text-ink">{t.title}</p><p className="mt-0.5 text-sm leading-relaxed text-muted">{t.text}</p></div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
