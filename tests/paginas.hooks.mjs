import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url).href;
const ts = createRequire(import.meta.url)("typescript");
const WITH_EXT = /\.(tsx?|m?js|cjs|json|css|jpe?g|png|webp|svg)$/i;

export async function resolve(s, c, next) {
  if (s.startsWith("@/")) s = SRC + s.slice(2);
  if ((s.startsWith(".") || s.startsWith("file:")) && !WITH_EXT.test(s)) {
    for (const ext of [".ts", ".tsx", "/index.ts", "/index.tsx"]) { try { return await next(s + ext, c); } catch { /* la siguiente */ } }
  }
  return next(/^next\/[^.]+$/.test(s) ? `${s}.js` : s, c);
}

export async function load(url, c, next) {
  if (/\.(jpe?g|png|webp|css|svg)$/i.test(url)) return { format: "module", source: 'export default { src: "" }', shortCircuit: true };
  if (!/\/src\/.*\.tsx?$/.test(url)) return next(url, c);
  const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), "utf8"), { compilerOptions: { module: 99, target: 99, jsx: 4 } });
  return { format: "module", source: outputText, shortCircuit: true };
}
