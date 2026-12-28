"use client";
// Entregas automáticas → Regalos de la tienda de Fortnite: los envía el panel de regalos del dueño por su API. Aquí se ve si
// está conectado, se hace la prueba y se encienden. La clave y el secreto viven en el servidor: esta pantalla solo sabe si están.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Check, CircleCheck, CircleDashed, CircleX, Gift, Loader2, RefreshCw, TriangleAlert } from "lucide-react";
import { dot, limaWhen } from "@/lib/limaWhen";
import { PEN_PER_100_VBUCKS } from "@/data/fortnite";
import { tone, toneBox, type Tone } from "@/lib/tones";
import { adminFetch, RELOAD_EVENT } from "./panel/api";
import { ask, snack } from "./panel/ask";
import { CopyBtn, Switch } from "./panel/ui";

interface TestStep { id: string; text: string; ok: boolean | null; note?: string }
export interface GiftsData {
  success: boolean; mode: "off" | "test" | "live"; badKey: boolean; ready: boolean; on: boolean; waiting: number;
  me: null | { ok: true; shop: string; test: boolean; centsPer100: number | null; accounts: number; giftsNow: number; vbucks: number } | { ok: false; error: string };
  test: null | { run: string; at: string; state: "running" | "done" | "stopped"; steps: TestStep[] };
  hook: { url: string; secret: boolean; last: { type: string; test: boolean; at: string } | null; bad: { at: string; why: string } | null };
  error?: string;
}

const HOOK: Record<string, string> = {
  "order.item.waiting": "regalo que sigue en espera",
  "order.item.sent": "regalo enviado", "order.item.failed": "regalo que falló", "order.item.cancelled": "regalo cancelado", ping: "aviso de prueba", test: "aviso de prueba",
};
const n = (v: number) => v.toLocaleString("en-US"); // miles con coma, como en Perú

/** Un paso de la conexión: hecho o por hacer. */
const Step = ({ done, title, children }: { done: boolean; title: string; children?: ReactNode }) => (
  <li className="flex gap-3">
    {done ? <CircleCheck size={19} aria-label="Listo" className="mt-px flex-shrink-0 text-ok" /> : <CircleDashed size={19} aria-label="Falta" className="mt-px flex-shrink-0 text-subtle" />}
    <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{title}</p>{children && <div className="mt-0.5 text-[13px] leading-relaxed text-muted">{children}</div>}</div>
  </li>
);
const Warn = ({ children }: { children: ReactNode }) => (
  <p className="flex gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed text-ink" style={toneBox("warn")}><TriangleAlert size={17} aria-hidden className="mt-0.5 flex-shrink-0" /><span className="min-w-0 break-words">{children}</span></p>
);
const Stat = ({ label, children }: { label: string; children: ReactNode }) => (
  <div><p className="text-[13px] text-muted">{label}</p><p className="text-xl font-bold leading-tight tabular-nums text-ink">{children}</p></div>
);

export default function GiftsCard() {
  const [data, setData] = useState<GiftsData | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState<"" | "on" | "test" | "fresh">("");
  const seq = useRef(0);
  const load = useCallback(async (fresh = false) => {
    const mine = ++seq.current;
    try {
      const res = await adminFetch(`/api/admin-gifts${fresh ? "?fresh=1" : ""}`), json = (await res.json()) as GiftsData;
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      if (mine === seq.current) { setData(json); setError(""); }
    } catch (err) {
      if (mine === seq.current) setError(err instanceof Error ? err.message : "No se pudo leer.");
    }
  }, []);
  const testing = data?.test?.state === "running";
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
    void load();
    const iv = setInterval(() => { if (document.visibilityState === "visible") void load(); }, testing ? 4_000 : 30_000);
    return () => clearInterval(iv);
  }, [load, testing]);

  async function send(kind: "on" | "test", url: string, method: "PUT" | "POST", body: object): Promise<boolean> {
    setBusy(kind);
    let problem = "";
    try {
      const res = await adminFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) problem = typeof json?.error === "string" ? json.error : `No se pudo guardar (error ${res.status}).`;
    } catch { problem = "No se pudo conectar con el servidor. Inténtalo de nuevo."; }
    await load(kind === "on");
    setBusy("");
    if (problem) snack({ text: problem, ok: false });
    return !problem;
  }
  async function toggle(d: GiftsData) {
    if (!d.on && !(await ask({ title: "¿Encender los regalos automáticos?", confirm: "Encender", tone: "success",
      body: "Desde ahora:\n• Antes de pagar, la web comprueba si el cliente puede recibir el regalo y se lo dice.\n• Al confirmar un pago, el regalo se pide solo a tu panel y sale en cuanto Fortnite lo permita.\n• Al llegar, el pedido pasa a Entregado y se le avisa al cliente.\n\nLos pases siguen a mano." }))) return;
    if (d.on && !(await ask({ title: "¿Apagar los regalos automáticos?", confirm: "Apagar", tone: "danger",
      body: `Los próximos se envían a mano, como antes.${d.waiting ? `\n\n${d.waiting === 1 ? "El regalo que ya está" : `Los ${d.waiting} regalos que ya están`} en la cola de tu panel ${d.waiting === 1 ? "sale" : "salen"} igual: para que no, detén${d.waiting === 1 ? "lo" : "los"} desde su pedido.` : ""}` }))) return;
    if (await send("on", "/api/admin-gifts", "PUT", { on: !d.on })) {
      window.dispatchEvent(new Event(RELOAD_EVENT)); // cambia qué se enviará solo al confirmar cada pago
      snack({ text: d.on ? "Apagados: los próximos regalos se envían a mano." : "Encendidos: los próximos pagos que confirmes se envían solos.", ok: true });
    }
  }

  const head = (state: { text: string; tone: Tone } | null, right?: ReactNode) => (
    <div className="flex items-start gap-3 px-4 pt-4 lg:px-5">
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl" style={tone("violet")}><Gift size={20} aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <h2 id="regalos-auto" className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ink">Regalos de la tienda de Fortnite
          {state && <span className="pill" style={tone(state.tone)}>{state.text}</span>}</h2>
        <p className="mt-0.5 text-[13px] text-muted">Los envía tu panel de regalos cuando confirmas el pago.</p>
      </div>
      {right}
    </div>
  );
  if (!data) return (
    <section aria-labelledby="regalos-auto" className="panel pb-4">{head(null)}
      <p className="flex items-center gap-2 px-4 pt-3 text-[13px] text-muted lg:px-5">{error ? <>No se pudo leer: {error} <button type="button" onClick={() => void load()} className="font-semibold text-primary underline underline-offset-2">Reintentar</button></> : <><Loader2 size={15} aria-hidden className="animate-spin" /> Leyendo…</>}</p>
    </section>
  );

  const { mode, badKey, ready, on, me, test, hook } = data, connected = !!me?.ok, live = mode === "live";
  const cents = me?.ok ? me.centsPer100 : null, mine = Math.round(PEN_PER_100_VBUCKS * 100);
  const state: { text: string; tone: Tone } = badKey ? { text: "La clave no es válida", tone: "danger" } : mode === "off" ? { text: "Falta conectarlos", tone: "gray" }
    : me && !me.ok ? { text: "Sin conexión con tu panel", tone: "danger" } : mode === "test" ? { text: "Con clave de prueba", tone: "info" } : on ? { text: "Encendidos", tone: "ok" } : { text: "Apagados", tone: "gray" };
  const passed = test?.steps.filter((s) => s.ok).length ?? 0, failed = test?.steps.filter((s) => s.ok === false).length ?? 0;

  return (
    <section aria-labelledby="regalos-auto" className="panel pb-4">
      {head(state, (ready || on) && <Switch on={on} busy={busy === "on"} disabled={busy !== "" || (!on && !ready)} onClick={() => void toggle(data)} label="Regalos automáticos de la tienda de Fortnite" />)}
      <div className="space-y-4 px-4 pt-4 lg:px-5">
        {error && <Warn>No se pudo actualizar: {error} Lo que ves puede haber cambiado.</Warn>}
        {on && !ready && <Warn>Están encendidos, pero el servidor {mode === "test" ? "tiene una clave de prueba" : "no tiene una clave que sirva"}: mientras tanto, los regalos van a mano.</Warn>}
        {me && !me.ok && <Warn>{me.error}</Warn>}

        {me?.ok && (
          <div className="flex flex-wrap items-end gap-x-9 gap-y-4 border-t border-line-soft pt-4">
            <Stat label="Cuentas conectadas">{n(me.accounts)}</Stat>
            <Stat label="Regalos disponibles ahora">{n(me.giftsNow)}</Stat>
            <Stat label="Pavos en tus cuentas">{n(me.vbucks)}</Stat>
            {data.waiting > 0 && <Stat label="En camino">{n(data.waiting)}</Stat>}
            <button type="button" disabled={busy !== ""} onClick={async () => { setBusy("fresh"); await load(true); setBusy(""); }} className="btn btn-ghost btn-sm -ml-3 max-sm:min-h-11"><RefreshCw size={15} aria-hidden className={busy === "fresh" ? "animate-spin" : ""} /> Actualizar</button>
          </div>
        )}
        {me?.ok && !me.accounts && <Warn>Tu panel no tiene ninguna cuenta conectada: conéctalas allá para poder enviar regalos.</Warn>}
        {me?.ok && live && cents != null && cents !== mine && <Warn>En tu panel cobras S/ {(cents / 100).toFixed(2)} por cada 100 pavos y en esta web, S/ {PEN_PER_100_VBUCKS.toFixed(2)}. El cliente paga el precio de esta web.</Warn>}

        {(!live || !connected || !hook.secret || !on) && (
          <ol className="space-y-3.5 border-t border-line-soft pt-4">
            <Step done={connected} title="Clave de tu panel">
              {connected ? (mode === "test" ? <>Conectada con una clave de prueba: no se envía nada de verdad.</> : <>Conectada{me?.ok && me.shop ? <> a <b className="text-ink">{me.shop}</b></> : null}.</>)
                : <>En tu panel de regalos: <b className="text-ink">Gestión → API para tu web</b> → crea una clave (empieza con la de prueba, <code>ks_test_…</code>). En Railway, en el servicio del servidor, guárdala en <b className="text-ink">Variables</b> con el nombre <code>KIDSTORE_API_KEY</code>. No la pegues aquí ni en un chat.</>}
            </Step>
            <Step done={hook.secret && !!hook.last && !hook.bad} title="Avisos de tu panel">
              <>En la misma pantalla de tu panel, en el botón «Avisos» de la clave que estés usando (cada una tiene los suyos), pega esta dirección:</>
              <span className="mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-page py-1 pl-3 pr-1"><span className="min-w-0 flex-1 break-all font-mono text-xs text-ink">{hook.url}</span><CopyBtn text={hook.url} label="Copiar" what="la dirección" /></span>
              <span className="mt-1.5 block">{hook.secret ? "El secreto ya está en el servidor. " : <>Guarda el secreto que te muestra (<code>whsec_…</code>) en Railway como <code>KIDSTORE_WEBHOOK_SECRET</code>. </>}{!hook.last && "Después pulsa «Enviar aviso de prueba» en tu panel: aquí se verá que llegó."}</span>
            </Step>
            <Step done={test?.state === "done" && !failed} title="La prueba">
              {mode === "test" ? "Recorre todos los casos con tu clave de prueba. Tarda unos 5 minutos y no envía nada de verdad ni toca pedidos." : live ? "Se hace con una clave de prueba." : "Se activa al poner la clave de prueba."}
            </Step>
            <Step done={live && on} title="Encenderlos">{live ? "Usa el interruptor de arriba." : <>Cuando la prueba salga bien, cambia <code>KIDSTORE_API_KEY</code> y el secreto por los reales (<code>ks_live_…</code>) y enciéndelos aquí.</>}</Step>
          </ol>
        )}
        {(hook.last || hook.bad) && (
          <div className="space-y-2 text-[13px] text-muted">
            {hook.last && <p>Último aviso de tu panel: {HOOK[hook.last.type] ?? hook.last.type}{hook.last.test ? " (de prueba)" : ""}, {dot(limaWhen(hook.last.at))}</p>}
            {hook.bad && <Warn>Llegó un aviso con la firma equivocada {limaWhen(hook.bad.at)}: casi siempre es el secreto mal copiado. Revisa <code>KIDSTORE_WEBHOOK_SECRET</code> en Railway. Los regalos salen igual, pero esta web se entera más tarde.</Warn>}
          </div>
        )}

        {mode === "test" && (
          <div className="space-y-3 border-t border-line-soft pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={testing || busy !== "" || !connected} onClick={() => void send("test", "/api/admin-gifts/test", "POST", {})} className="btn btn-primary btn-sm max-sm:min-h-11">
                {testing || busy === "test" ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <Check size={15} aria-hidden />} {testing ? "Probando…" : test ? "Repetir la prueba" : "Hacer la prueba"}
              </button>
              {test && <p role="status" className="text-[13px] text-muted">{testing ? `${passed + failed} de ${test.steps.length} casos. Puedes cerrar esta página: sigue sola.`
                : test.state === "stopped" ? "Se interrumpió: repítela." : failed ? `${failed === 1 ? "Falló 1 caso" : `Fallaron ${failed} casos`}: mira por qué abajo.` : `Todo bien (${limaWhen(test.at)}).`}</p>}
            </div>
            {test && (
              <ul className="space-y-1.5">
                {test.steps.map((s) => (
                  <li key={s.id} className="flex items-start gap-2.5 text-[13px]">
                    {s.ok === true ? <CircleCheck size={16} aria-label="Bien" className="mt-0.5 flex-shrink-0 text-ok" /> : s.ok === false ? <CircleX size={16} aria-label="Falló" className="mt-0.5 flex-shrink-0 text-danger" />
                      : testing ? <Loader2 size={16} aria-label="En marcha" className="mt-0.5 flex-shrink-0 animate-spin text-subtle" /> : <CircleDashed size={16} aria-label="Sin probar" className="mt-0.5 flex-shrink-0 text-subtle" />}
                    <span className="min-w-0 break-words"><span className="font-semibold text-ink">{s.text}</span>{s.note && <span className="block text-muted">{s.note}</span>}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
