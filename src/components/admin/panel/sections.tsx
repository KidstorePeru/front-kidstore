"use client";
// Secciones que no se abren todos los días: su código baja aparte, para que el panel abra antes. Con el panel ya en marcha se
// traen de fondo (preloadSections): entrar es inmediato, y a un panel que lleva días abierto no le faltan sus archivos cuando
// ya hay otra versión publicada.
import dynamic from "next/dynamic";
import { useEffect, useState, type ComponentType } from "react";
import { CloudOff, Loader2, RefreshCw } from "lucide-react";
import { timeoutSignal } from "@/lib/timeoutSignal";
import { Empty, Loading } from "./ui";

/** No bajó: sin conexión, o el panel se abrió antes de publicar otra versión. El menú y lo demás siguen funcionando. */
function NotLoaded() {
  const [state, setState] = useState<"idle" | "busy" | "off">("idle");
  // Recargar sin conexión dejaría la página de error del navegador: antes se mira si la web responde.
  async function reload() {
    setState("busy");
    const up = await fetch(window.location.href, { method: "HEAD", cache: "no-store", signal: timeoutSignal(10_000) }).then((r) => r.ok, () => false);
    if (up) window.location.reload(); else setState("off");
  }
  return (
    <div role="alert">
      <Empty Icon={CloudOff} title="No se pudo abrir esta sección" text={state === "off" ? "La web todavía no responde. Revisa tu conexión y vuelve a intentarlo." : "Se cortó la conexión o hay una versión nueva del panel. Al recargar vuelves a esta misma sección."}>
        <button type="button" disabled={state === "busy"} onClick={() => void reload()} className="btn btn-primary">
          {state === "busy" ? <Loader2 size={16} aria-hidden className="animate-spin" /> : <RefreshCw size={16} aria-hidden />} Recargar el panel
        </button>
      </Empty>
    </div>
  );
}

/** Con la red colgada la descarga ni llega ni falla: a los 20 s se ofrece recargar. Si al final llega, la sección se abre igual. */
function Opening() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 20_000); return () => clearTimeout(t); }, []);
  return slow ? <NotLoaded /> : <div className="mx-auto max-w-[1180px]"><Loading label="Abriendo la sección…" n={3} h={110} /></div>;
}
const loading = () => <Opening />;
const loads: (() => Promise<unknown>)[] = [];
/** Lo intenta dos veces; si no baja, la sección lo dice en su sitio en vez de tumbar el panel entero. */
function section<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  loads.push(load);
  return dynamic<P>(() => load().catch(load).catch(() => ({ default: NotLoaded })), { loading });
}
export const preloadSections = () => { for (const load of loads) load().catch(() => { /* se vuelve a pedir al entrar */ }); };

export const TabEntregas = section(() => import("../TabEntregas"));
export const TabReclamos = section(() => import("../TabReclamos"));
export const TabResenas = section(() => import("../TabResenas"));
export const TabSeguridad = section(() => import("../TabSeguridad"));
export const TabTemporada = section(() => import("../TabTemporada"));
export const TabProductos = section(() => import("./TabProductos"));
export const TabFlujo = section(() => import("./TabFlujo"));
export const AdminGuide = section(() => import("../AdminGuide"));
