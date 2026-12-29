// Carga los componentes de verdad (.tsx) en Node, para comparar las reglas con lo que piden las páginas de los juegos.
import { register } from "node:module";
import * as React from "react";

register(new URL("./paginas.hooks.mjs", import.meta.url));
process.env.NEXT_PUBLIC_API_URL ??= "http://servidor.falso";
process.env.NEXT_PUBLIC_API_KEY ??= "x";
export const loadPage = (path) => import(new URL("../src/" + path, import.meta.url).href);

/** Dibuja cambiando lo que contestan algunos hooks: al dibujar sin navegador no hay hora del cliente ni moneda elegida. `draw`
 *  recibe el componente que envuelve la página; al terminar, los hooks quedan como estaban. */
export async function withHooks(change, draw) {
  const inner = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  let hooks, saved;
  const Swap = ({ children }) => {
    if (!hooks) { hooks = inner.H; saved = { ...hooks }; Object.assign(hooks, change(saved)); }
    return children;
  };
  try { return await draw(Swap); } finally { if (hooks) Object.assign(hooks, saved); }
}
