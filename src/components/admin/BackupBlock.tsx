"use client";
// Panel → Seguridad: respaldo diario de la base de datos. Aquí se ve si está al día, se hace uno a mano, se descargan (cifrados)
// y se saca el código que los abre.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { ChevronDown, CircleAlert, CircleCheck, Clock, DatabaseBackup, Download, EyeOff, ImageIcon, KeyRound, LoaderCircle, TriangleAlert, type LucideIcon } from "lucide-react";
import { backupInfo, sizeText, stepText, type Backup, type BackupInfo, type BackupState } from "@/lib/backupInfo";
import { when } from "@/lib/limaTime";
import { tone, toneBox } from "@/lib/tones";
import { newTotpSecret } from "@/lib/totpSetup";
import { call, Card, CopyButton, Failed, NEEDS_UPDATE, Note, Skeleton, Var, type Load } from "./securityUi";

const URL_ = "/api/admin-backups", POLL_MS = 2000, SHOWN = 8;
/** Al aparecer recibe el foco: quien usa teclado o lector de pantalla no vuelve al inicio de la página. */
const takeFocus = (el: HTMLElement | null) => { el?.focus(); };
const ICON: Record<BackupInfo["tone"], LucideIcon> = { ok: CircleCheck, warn: Clock, danger: TriangleAlert, info: DatabaseBackup };

export default function BackupBlock({ onChange }: { onChange: () => void }) {
  const [list, setList] = useState<Load<BackupState>>({ state: "loading" });
  const [beat, setBeat] = useState(0); // cada consulta mientras hay uno en marcha, haya salido bien o no
  const [asked, setAsked] = useState<{ busy: boolean; id?: number; error?: string }>({ busy: false });
  const [seen, setSeen] = useState(false); // ya vio aquí su código de recuperación

  // Si una consulta falla mientras se mira el avance, se queda lo que ya se veía.
  const load = useCallback(async () => {
    const r = await call<BackupState>(URL_);
    const next: Load<BackupState> = r.state === "ok" && !Array.isArray(r.data.backups) ? { state: "old" } : r;
    setList((l) => (l.state === "ok" && next.state !== "ok" ? l : next));
    setBeat((n) => n + 1);
    return next;
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
  useEffect(() => { void load(); }, [load]);

  const data = list.state === "ok" ? list.data : null, running = data?.running ?? null, live = !!running;
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => void load(), POLL_MS);
    return () => clearTimeout(t);
  }, [live, beat, load]);

  async function make() {
    setAsked({ busy: true });
    const r = await call<{ id: number }>(URL_, { method: "POST" });
    await load();
    setAsked(r.state === "ok" ? { busy: false, id: r.data.id } : { busy: false, error: r.state === "error" ? r.text : r.state === "old" ? NEEDS_UPDATE : undefined });
    if (r.state === "ok") onChange();
  }

  const info = data && backupInfo(data);
  const mine = data?.backups.find((b) => b.id === asked.id);
  const said = running ? stepText(running.step) : asked.busy ? "Empezando…" : asked.error ?? (mine?.status === "ok" ? "Listo: respaldo hecho y comprobado." : mine?.status === "failed" ? `No salió. ${mine.error ?? "Inténtalo de nuevo."}` : "");
  return (
    <Card title="Respaldos" order="order-2" text="Cada día, desde las 4:00 a. m., se guarda sola una copia cifrada de tus pedidos, clientes y chats, y se comprueba que se puede abrir."
      side={info && <span className="pill whitespace-nowrap text-[13px]" style={tone(info.tone)}>{info.pill}</span>}>
      {list.state === "loading" && <Skeleton rows={2} />}
      {list.state === "error" && <Failed text={list.text} onRetry={() => { setList({ state: "loading" }); void load(); }} />}
      {list.state === "old" && <Note>{NEEDS_UPDATE}</Note>}
      {data && info && (
        <div className="space-y-4">
          <Status info={info} config={data.config} />
          {data.newCode && !seen && (
            <div className="flex items-start gap-3 rounded-xl px-4 py-3.5" style={toneBox("warn")}>
              <KeyRound size={20} className="mt-0.5 flex-shrink-0" aria-hidden />
              <p className="min-w-0 text-sm leading-relaxed text-ink"><strong>Tu código de recuperación cambió: guarda el nuevo.</strong> Se cambió la clave en Railway, y el código que tenías ya no abre los respaldos nuevos. Conserva también el anterior: abre los de antes.</p>
            </div>
          )}
          {data.config.ready && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="button" onClick={() => void make()} disabled={live || asked.busy} className="btn btn-secondary w-full sm:w-auto">
                {live || asked.busy ? <LoaderCircle size={18} className="animate-spin" aria-hidden /> : <DatabaseBackup size={18} aria-hidden />}
                {live || asked.busy ? "Haciendo el respaldo…" : "Hacer uno ahora"}
              </button>
              <p role="status" className={`min-w-0 text-sm ${asked.error && !live ? "font-semibold text-ink" : "text-muted"}`}>{said}</p>
            </div>
          )}
          <Files backups={data.backups} check={load} onDownload={onChange} />
        </div>
      )}
      {/* También si la base no responde: es justo cuando más falta hace. */}
      {list.state !== "loading" && list.state !== "old" && (!data || data.config.key === "ok") && <RecoveryCode onSeen={() => { setSeen(true); onChange(); }} />}
      {list.state !== "loading" && list.state !== "old" && (
        <div className="mt-5 border-t border-line-soft pt-5">
          <Note icon={ImageIcon}>Las imágenes (capturas de pago y fotos del chat) no van dentro: ya están aparte, en Cloudflare R2. Ahí se guardan también los respaldos, así que descarga uno de vez en cuando a tu computadora. Para restaurar uno, pídeselo a quien te ayuda con la web.</Note>
        </div>
      )}
    </Card>
  );
}

function Status({ info, config }: { info: BackupInfo; config: BackupState["config"] }) {
  const Icon = ICON[info.tone];
  return (
    <div className="flex items-start gap-3 rounded-xl px-4 py-3.5" style={toneBox(info.tone)}>
      <Icon size={20} className="mt-0.5 flex-shrink-0" aria-hidden />
      <div className="min-w-0 text-sm leading-relaxed text-ink">
        <p className="break-words font-bold">{info.title}</p>
        <p className="mt-0.5 break-words">{info.text}</p>
        {!config.ready && <Missing config={config} />}
      </div>
    </div>
  );
}

function Missing({ config }: { config: BackupState["config"] }) {
  // Al azar y no una frase inventada: quien consiga un archivo podría probar frases sin parar hasta dar con ella.
  const [fresh] = useState(newTotpSecret);
  return (
    <ul className="mt-2 space-y-1.5">
      {config.key !== "ok" && (
        <li>
          {config.key === "short" ? "La clave de los respaldos es demasiado corta. " : "Falta la clave que los cifra. "}
          En Railway, en el servicio del servidor (no el de la web), pon esta en la variable <Var>BACKUP_KEY</Var>. Si no existe, créala.
          <code aria-label="Clave" className="mt-2 block break-all rounded-lg bg-sunken px-3 py-2 font-mono text-[15px] font-semibold tracking-wide text-ink">{fresh}</code>
          <span className="mt-2 flex flex-wrap gap-2">
            <CopyButton text="BACKUP_KEY" label="Copiar nombre" />
            <CopyButton text={fresh} label="Copiar clave" />
          </span>
          <span className="mt-2 block text-[13px] leading-snug text-muted">Se creó al azar en esta pantalla: no se guarda ni se envía.</span>
        </li>
      )}
      {!config.storage && <li>El almacén de archivos (Cloudflare R2) no está conectado al servidor. Pídeselo a quien te ayuda con la web.</li>}
    </ul>
  );
}

/* ── Lista y descarga ───────────────────────────────────────────────────── */

function Files({ backups, check, onDownload }: { backups: Backup[]; check: () => Promise<Load<BackupState>>; onDownload: () => void }) {
  // La ruta de descarga vuelve aquí con ?descarga=no cuando no pudo.
  const [came] = useState(() => new URLSearchParams(window.location.search).get("descarga") === "no");
  const [failed, setFailed] = useState(came ? "No se pudo descargar ese respaldo. Inténtalo otra vez o prueba con el de otro día." : "");
  const [open, setOpen] = useState(came);
  const [all, setAll] = useState(false);
  const [going, setGoing] = useState<number | null>(null);
  const id = useId(), note = useRef<HTMLParagraphElement>(null);
  // En el celular el aviso puede quedar fuera de la pantalla (al volver de la descarga, la página se abre desde arriba).
  useEffect(() => {
    if (!failed) return;
    note.current?.focus({ preventScroll: true });
    note.current?.scrollIntoView({ block: "center" });
  }, [failed]);
  useEffect(() => {
    if (!came) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("descarga"); // al recargar no se repite el aviso
    window.history.replaceState(window.history.state, "", url);
  }, [came]);

  // Con la sesión vencida, el enlace abriría una página con el error: primero se comprueba (y check() lleva a la entrada).
  async function download(e: MouseEvent<HTMLAnchorElement>, b: Backup) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (going !== null) return;
    const href = e.currentTarget.href;
    setGoing(b.id); setFailed("");
    const r = await check();
    if (r.state === "ok") {
      window.location.assign(href);
      setTimeout(() => { setGoing(null); onDownload(); }, 4000);
    } else {
      setGoing(null);
      if (r.state !== "loading") setFailed("No se pudo descargar. Revisa tu internet e inténtalo de nuevo.");
    }
  }

  if (backups.length === 0) return null;
  const rows = all ? backups : backups.slice(0, SHOWN), saved = backups.filter((b) => b.status === "ok").length;
  return (
    <div>
      {failed && <p ref={note} tabIndex={-1} role="alert" className="mb-3 rounded-xl px-4 py-3 text-sm font-semibold" style={toneBox("danger")}>{failed}</p>}
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl text-left text-sm font-semibold text-ink">
        {saved === 0 ? "Ver los intentos" : saved === 1 ? "Ver el respaldo guardado" : `Ver los ${saved} respaldos guardados`}
        <ChevronDown size={18} className={`flex-shrink-0 text-subtle transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div id={id} hidden={!open}>
        <ul className="divide-y divide-line-soft">
          {rows.map((b) => (
            <li key={b.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-ink first-letter:uppercase">{when(b.at)}</p>
                <p className="mt-0.5 break-words text-[13px] leading-snug text-subtle">
                  {b.status === "ok" ? [sizeText(b.size), b.auto ? "automático" : "hecho a mano"].filter(Boolean).join(" · ") : b.status === "running" ? "En marcha…" : <span className="text-danger">Falló: {b.error ?? "no se pudo hacer."}</span>}
                </p>
                {b.otherKey && <p className="mt-0.5 text-[13px] leading-snug text-warn">Se abre con tu código anterior.</p>}
              </div>
              {b.status === "ok" && (
                <a href={`${URL_}/${b.id}/file`} onClick={(e) => void download(e, b)} aria-label={`Descargar el respaldo: ${when(b.at)}`} className="btn btn-secondary btn-sm flex-shrink-0 max-sm:min-h-11">
                  {going === b.id ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : <Download size={16} aria-hidden />} Descargar
                </a>
              )}
            </li>
          ))}
        </ul>
        {!all && backups.length > SHOWN && <button type="button" onClick={() => setAll(true)} className="btn btn-secondary mt-3 w-full">Ver todos</button>}
        <p className="mt-3 text-[13px] leading-snug text-subtle">Se guardan los de los últimos 30 días y el primero de cada mes durante 6 meses. Van cifrados: sin el código de recuperación no se abren.</p>
      </div>
    </div>
  );
}

/* ── Código de recuperación ─────────────────────────────────────────────── */

const HIDE_MS = 5 * 60_000; // que no se quede a la vista si se olvida la pestaña abierta

function RecoveryCode({ onSeen }: { onSeen: () => void }) {
  const [step, setStep] = useState<"" | "ask" | "busy">("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [closed, setClosed] = useState(false); // lo cerró la persona: el foco vuelve al botón. Si se ocultó solo, no se le mueve nada
  const field = useRef<HTMLInputElement>(null), id = useId();
  const close = (byHand: boolean) => { setClosed(byHand); setCode(""); setStep(""); setError(""); };
  useEffect(() => { if (!code) return; const t = setTimeout(() => close(false), HIDE_MS); return () => clearTimeout(t); }, [code]);

  async function ask(e: FormEvent) {
    e.preventDefault();
    if (step === "busy") return;
    const password = field.current?.value ?? "";
    if (!password) { setError("Escribe tu contraseña del panel."); field.current?.focus(); return; }
    setStep("busy"); setError("");
    const r = await call<{ code: string }>(`${URL_}/key`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    if (r.state === "ok" && r.data.code) { setCode(r.data.code); setStep(""); onSeen(); return; }
    setStep("ask");
    setError(r.state === "error" ? r.text : r.state === "old" ? NEEDS_UPDATE : "");
    if (field.current) { field.current.value = ""; field.current.focus(); }
  }

  return (
    <div className="mt-5 border-t border-line-soft pt-5">
      <h3 className="flex items-center gap-2 text-[15px] font-bold text-ink"><KeyRound size={17} className="flex-shrink-0 text-subtle" aria-hidden /> Código de recuperación</h3>
      <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">Abre tus respaldos aunque se pierda el servidor. Guárdalo <strong className="text-ink">fuera de la web</strong>: en papel o en tu gestor de contraseñas. No se lo mandes a nadie por chat.</p>
      {code ? (
        <div ref={takeFocus} tabIndex={-1} role="group" aria-label="Tu código de recuperación" className="mt-4 rounded-xl bg-sunken p-4">
          <p className="grid select-all grid-cols-4 justify-items-center gap-x-1 gap-y-2 font-mono text-[15px] font-semibold tracking-wide text-ink sm:grid-cols-7" aria-label={`Código de recuperación: ${code}`} role="img">
            {code.split("-").map((g, i) => <span key={i} aria-hidden>{g}</span>)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <CopyButton text={code} label="Copiar" />
            <button type="button" onClick={() => close(true)} className="btn btn-ghost btn-sm max-sm:min-h-11 max-sm:flex-1"><EyeOff size={16} aria-hidden /> Ocultar</button>
          </div>
          <p className="mt-3 text-[13px] leading-snug text-subtle">Sale de la variable <Var>BACKUP_KEY</Var> de Railway o, si no existe, de <Var>CHAT_VAULT_KEY</Var> o <Var>ADMIN_SESSION_TOKEN</Var>. Si la cambias, cambia el código: guarda también el nuevo.</p>
        </div>
      ) : step ? (
        <form onSubmit={(e) => void ask(e)} className="mt-4 rounded-xl bg-sunken p-4">
          <label htmlFor={id} className="field-label">Vuelve a escribir tu contraseña del panel</label>
          <input ref={field} id={id} type="password" autoComplete="current-password" autoFocus maxLength={500} aria-invalid={!!error} aria-describedby={error ? `${id}-e` : undefined} className="field w-full" />
          {error && <p id={`${id}-e`} role="alert" className="field-error flex items-start gap-1.5"><CircleAlert size={15} className="mt-0.5 flex-shrink-0" aria-hidden />{error}</p>}
          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-row-reverse sm:justify-end">
            <button type="submit" disabled={step === "busy"} className="btn btn-primary btn-sm min-h-11 max-sm:order-last">{step === "busy" ? "Comprobando…" : "Ver el código"}</button>
            <button type="button" onClick={() => close(true)} className="btn btn-secondary btn-sm min-h-11">Cancelar</button>
          </div>
        </form>
      ) : (
        <button ref={closed ? takeFocus : undefined} type="button" onClick={() => setStep("ask")} className="btn btn-secondary mt-4 w-full sm:w-auto"><KeyRound size={18} aria-hidden /> Ver el código</button>
      )}
    </div>
  );
}
