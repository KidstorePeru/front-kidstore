// Colores de estado de la web: el mismo tono se lee bien en claro y en oscuro (globals.css: --ok, --warn…).
export type Tone = "ok" | "warn" | "info" | "danger" | "violet" | "pink" | "cyan" | "gray" | "primary";

/** Texto + fondo suave de un tono: <span className="pill" style={tone("ok")}>. */
export const tone = (t: Tone): { color: string; background: string } => ({ color: `var(--${t})`, background: `var(--${t}-soft)` });

/** Igual, con borde del mismo color (avisos). */
export const toneBox = (t: Tone) => ({ ...tone(t), border: `1px solid color-mix(in srgb, var(--${t}) 32%, transparent)` });
