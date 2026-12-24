// Carga los componentes de verdad (.tsx) en Node, para comparar las reglas con lo que piden las páginas de los juegos.
import { register } from "node:module";

register(new URL("./paginas.hooks.mjs", import.meta.url));
process.env.NEXT_PUBLIC_API_URL ??= "http://servidor.falso";
process.env.NEXT_PUBLIC_API_KEY ??= "x";
export const loadPage = (path) => import(new URL("../src/" + path, import.meta.url).href);
