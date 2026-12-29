import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url).href;
const ts = createRequire(import.meta.url)("typescript");
const WITH_EXT = /\.(tsx?|m?js|cjs|json|css|jpe?g|png|webp|svg)$/i;

// Next los cambia al compilar y en Node no se dejan dibujar: un enlace y una imagen normales, con lo que recibe el cliente.
const NEXT = {
  "next/link": `export default ({ href, prefetch, replace, scroll, ...rest }) => h("a", { href, ...rest }); export const useLinkStatus = () => ({ pending: false });`,
  "next/image": `export default ({ src, fill, priority, quality, ...rest }) => h("img", { src, ...rest });`,
};

export async function resolve(s, c, next) {
  if (NEXT[s]) return { url: `virtual:${s}`, shortCircuit: true };
  if (s.startsWith("@/")) s = SRC + s.slice(2);
  if ((s.startsWith(".") || s.startsWith("file:")) && !WITH_EXT.test(s)) {
    for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) { try { return await next(s + ext, c); } catch { /* la siguiente */ } }
  }
  return next(/^next\/[^.]+$/.test(s) ? `${s}.js` : s, c);
}

export async function load(url, c, next) {
  const stub = NEXT[url.replace("virtual:", "")];
  if (stub) return { format: "module", shortCircuit: true, source: `import { createRequire } from "node:module"; const { createElement: h } = createRequire(${JSON.stringify(SRC)})("react"); ${stub}` };
  if (/\.(jpe?g|png|webp|css|svg)$/i.test(url)) return { format: "module", source: 'export default { src: "" }', shortCircuit: true };
  if (!/\/src\/.*\.tsx?$/.test(url)) return next(url, c);
  const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: 99, target: 99, jsx: 4 } });
  return { format: "module", source: outputText, shortCircuit: true };
}
