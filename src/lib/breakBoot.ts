import { announcedFrom, BREAKS } from "./serviceHours";

/** El descanso anunciado, si aún no termina (se mira al generar la página). */
export const nextBreak = (now = Date.now()) => BREAKS.slice(-1).find((b) => b.to > now) ?? null;

/** Script en línea del <head>: el anuncio (BreakBar) se ve desde el primer momento y no empuja la página al cargar, con el
 *  texto que toca: «soon» (hoy cerramos antes) o «now» (de descanso). Después lo decide el componente, minuto a minuto. */
export const breakBootScript = (b: { from: number; to: number }) =>
  `(function(){var n=Date.now();if(n>=${announcedFrom(b)}&&n<${b.to})document.documentElement.setAttribute("data-break",n<${b.from}?"soon":"now")})()`;
