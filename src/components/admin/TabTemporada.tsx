"use client";
// Panel → Temporada: Automática (por fechas), Encendida o Apagada. Encendida / Apagada valen
// hasta el fin de esa temporada y luego vuelven solas a Automática (lo decide el servidor).
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, Check, ExternalLink, EyeOff, Loader2, Power, type LucideIcon } from "lucide-react";
import { adminFetch } from "./panel/api";
import { ask, snack } from "./panel/ask";
import { Tag } from "./panel/status";
import { LoadError, Loading } from "./panel/ui";

type Mode = "auto" | "on" | "off";
interface SeasonAdmin {
  success: boolean;
  season: string | null;
  mode: Mode;
  source: "calendar" | "panel";
  until: string | null;
  override: { mode: Mode; season: string; setAt: string; until: string } | null;
  target: { id: string; start: string; end: string } | null;
  history: { id: number; action: string; detail: { mode?: Mode; previous?: Mode; until?: string | null }; at: string }[];
  error?: string;
}

const NAMES: Record<string, string> = { halloween: "Halloween" };
const MODE_LABEL: Record<Mode, string> = { auto: "Automática", on: "Encendida", off: "Apagada" };

// Fechas en hora de Lima. `end` es exclusivo (00:00 del día siguiente): se muestra el minuto anterior.
const fmt = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: "long", timeStyle: "short" }) =>
  iso ? new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", hourCycle: "h23", ...opts }) : "—";
const lastMinute = (iso: string) => new Date(Date.parse(iso) - 60_000).toISOString();

export default function TabTemporada() {
  const [data, setData] = useState<SeasonAdmin | null>(null);
  const [saving, setSaving] = useState<Mode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasData = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await adminFetch("/api/admin-season");
      const json = (await res.json()) as SeasonAdmin;
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      hasData.current = true;
      setData(json);
      setError(null);
    } catch (err) {
      // Si ya hay datos en pantalla, un fallo al refrescar no tapa lo que se ve.
      if (!hasData.current) setError(err instanceof Error ? err.message : "No se pudo leer la temporada.");
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { // no cargó: se vuelve a intentar solo
    if (!error) return;
    const iv = setInterval(() => void load(), 10_000);
    return () => clearInterval(iv);
  }, [error, load]);

  async function choose(mode: Mode) {
    // Encendida / Apagada valen hasta el FIN de la próxima temporada: en diciembre, "Encendida" dejaría
    // Halloween puesto casi un año y "Apagada" se saltaría el próximo Halloween entero. Se pregunta antes.
    if (mode !== "auto" && data?.mode !== mode) {
      const t = data?.target;
      // eslint-disable-next-line react-hooks/purity -- es un clic (no el render)
      const startsIn = t ? Date.parse(t.start) - Date.now() : NaN;
      const tName = t ? NAMES[t.id] ?? t.id : "la temporada";
      const question = !t
        ? (mode === "on" ? "No se pudo saber sus fechas: se verá en la web hasta que termine la próxima temporada." : null)
        : startsIn > 30 * 86400_000
          ? mode === "on"
            ? `${tName} empieza recién el ${fmt(t.start, { dateStyle: "long" })}.\n\nSi la enciendes ahora, la web se verá con ${tName} desde hoy hasta el ${fmt(lastMinute(t.end))}.`
            : `${tName} empieza el ${fmt(t.start, { dateStyle: "long" })}.\n\nSi la apagas ahora, ese ${tName} no se verá en la web (hasta el ${fmt(lastMinute(t.end))}).`
          : null;
      if (question && !(await ask({ title: `¿${mode === "on" ? "Encender" : "Apagar"} la temporada ahora?`, body: question, confirm: mode === "on" ? "Encender ahora" : "Apagar ahora" }))) return;
    }
    setSaving(mode);
    try {
      const res = await adminFetch("/api/admin-season", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const json = (await res.json()) as SeasonAdmin;
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      hasData.current = true;
      setData(json);
      snack({ text: `Modo «${MODE_LABEL[mode]}» guardado. La web lo aplica en menos de un minuto.`, ok: true });
    } catch (err) {
      snack({ text: err instanceof Error ? err.message : "No se pudo guardar.", ok: false });
    } finally {
      setSaving(null);
    }
  }

  const target = data?.target;
  const name = target ? NAMES[target.id] ?? target.id : "la próxima temporada";
  const endText = target ? fmt(lastMinute(target.end)) : "—";
  const modes: { id: Mode; title: string; Icon: LucideIcon; desc: string; tag?: string }[] = [
    {
      id: "auto", title: "Automática (por fechas)", Icon: CalendarClock, tag: "Recomendado",
      desc: target ? `${name} se enciende el ${fmt(target.start, { dateStyle: "long" })} a las 00:00 y se apaga sola el ${endText} (hora de Lima).` : "Sigue el calendario.",
    },
    { id: "on", title: "Encendida", Icon: Power, desc: `Se ve desde ahora aunque no hayan empezado las fechas. Dura hasta el ${endText} y luego vuelve sola a Automática.` },
    { id: "off", title: "Apagada", Icon: EyeOff, desc: `La web se ve con su diseño de siempre hasta el ${endText}; luego vuelve sola a Automática.` },
  ];

  if (!data) return error ? <LoadError what="los datos de la temporada" onRetry={() => void load()} /> : <Loading label="Cargando la temporada…" n={3} h={110} />;
  return (
    <div className="mx-auto grid max-w-[1180px] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <section className="panel overflow-hidden" aria-labelledby="modo-temporada">
        <div className="border-b border-line-soft p-4 lg:p-5">
          <p className="text-[13px] text-muted">Ahora la web se ve con</p>
          <h2 id="modo-temporada" className="mt-0.5 text-xl font-bold text-ink">{data.season ? `la decoración de ${NAMES[data.season] ?? data.season}` : "su diseño de siempre"}</h2>
          <p className="mt-1 text-[13px] text-muted">
            Modo <b className="text-ink">{MODE_LABEL[data.mode]}</b>
            {data.override
              ? <> hasta el {fmt(lastMinute(data.override.until))} (elegido el {fmt(data.override.setAt)})</>
              : data.until ? <> · {data.season ? "se apaga" : "próximo cambio"}: {fmt(data.season ? lastMinute(data.until) : data.until)}</> : null}
          </p>
        </div>
        <div role="radiogroup" aria-label="Modo de la temporada" className="space-y-2.5 p-4 lg:p-5">
          {modes.map((m) => {
            const active = data.mode === m.id;
            return (
              <button key={m.id} type="button" role="radio" aria-checked={active} disabled={saving !== null} onClick={() => { if (!active) void choose(m.id); }}
                className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors disabled:cursor-wait ${active ? "border-primary bg-primary-soft" : "border-line hover:border-line-strong hover:bg-card-hover"}`}>
                <m.Icon size={20} aria-hidden className={`mt-0.5 flex-shrink-0 ${active ? "text-primary" : "text-subtle"}`} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ink">{m.title}{m.tag && <Tag t="ok">{m.tag}</Tag>}</span>
                  <span className="mt-1 block text-[13px] leading-relaxed text-muted">{m.desc}</span>
                </span>
                {saving === m.id ? <Loader2 size={18} aria-hidden className="mt-0.5 flex-shrink-0 animate-spin text-primary" /> : active && <Check size={20} aria-hidden className="mt-0.5 flex-shrink-0 text-primary" />}
              </button>
            );
          })}
        </div>
      </section>

      <div className="space-y-5">
        <section className="panel p-4 lg:p-5">
          <h2 className="text-base font-bold text-ink">Vista previa, solo para ti</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">No cambia nada para los clientes: esa pestaña recuerda la vista previa hasta que la cierres.</p>
          <div className="mt-3 flex flex-col gap-2">
            {[
              { q: "halloween", label: "Ver con Halloween" },
              { q: "ninguna", label: "Ver sin temporada" },
              { q: "auto", label: "Volver a lo normal" },
            ].map((p) => (
              <a key={p.q} href={`/?temporada=${p.q}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary justify-between">{p.label} <ExternalLink size={16} aria-hidden className="text-subtle" /></a>
            ))}
          </div>
        </section>

        <section className="panel p-4 lg:p-5">
          <h2 className="text-base font-bold text-ink">Últimos cambios</h2>
          {!data.history.length ? <p className="mt-1 text-[13px] text-muted">Nadie ha cambiado el modo todavía.</p> : (
            <ul className="mt-2 divide-y divide-line-soft text-[13px] text-muted">
              {data.history.map((h) => (
                <li key={h.id} className="py-2.5">
                  <span className="block text-ink">{MODE_LABEL[h.detail.previous ?? "auto"]} → <b>{MODE_LABEL[h.detail.mode ?? "auto"]}</b></span>
                  {fmt(h.at, { dateStyle: "medium", timeStyle: "short" })}{h.detail.until ? ` · hasta el ${fmt(lastMinute(h.detail.until), { dateStyle: "medium", timeStyle: "short" })}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
