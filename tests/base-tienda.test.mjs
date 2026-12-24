// Piezas comunes de la tienda: la ventana (Dialog) y el ancho con que se piden las portadas.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

/** Monta Dialog.tsx con un React de juguete (sin navegador) y una ventana <dialog> de mentira. */
function mount(props) {
  const slots = [], el = { open: false, shown: 0, again: false, focus() {}, toggleAttribute(_n, on) { el.again = on; }, showModal() { el.open = true; el.shown++; }, close() { el.open = false; } };
  let i = 0, dirty = false, effects = [], node;
  const slot = (init) => (slots[i++] ??= init());
  const React = {
    useRef: (v) => slot(() => ({ current: v })),
    useId: () => "id",
    useState: (v) => { const s = slot(() => ({ v })); return [s.v, (f) => { s.v = typeof f === "function" ? f(s.v) : f; dirty = true; }]; },
    useEffect: (fn, deps) => { const s = slot(() => ({})); if (!s.deps || !deps || deps.some((d, n) => !Object.is(d, s.deps[n]))) effects.push(() => { s.off?.(); s.off = fn(); }); s.deps = deps; },
  };
  const jsx = (type, p) => ({ type, props: p });
  const mods = { react: React, "react/jsx-runtime": { jsx, jsxs: jsx }, "lucide-react": {}, "@/lib/backStep": { holdBackStep: () => undefined } };
  const js = ts.transpileModule(read("components/ui/Dialog.tsx"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exp = {};
  new Function("require", "exports", "document", "window", js)((n) => mods[n], exp,
    { documentElement: { clientWidth: 0, style: { setProperty() {} } }, querySelector: () => null }, { innerWidth: 0 });
  const render = () => { do { dirty = false; i = 0; effects = []; node = exp.default({ title: "Paga", children: null, ...props }); node.props.ref.current = el; effects.forEach((f) => f()); } while (dirty); };
  const event = () => ({ target: el, currentTarget: el, preventDefault() {} });
  render();
  return { el, set: (p) => { Object.assign(props, p); render(); }, browserCloses: () => { el.open = false; node.props.onClose(event()); render(); } };
}

test("si el navegador cierra la ventana y su dueño no quiere (está enviando), se vuelve a abrir sin animar", () => {
  let asked = 0;
  const w = mount({ open: true, onClose: () => { asked++; } });
  assert.deepEqual([w.el.open, w.el.shown, w.el.again], [true, 1, false]);
  w.browserCloses();
  assert.deepEqual([w.el.open, w.el.shown, w.el.again, asked], [true, 2, true, 1]);
  w.browserCloses();
  assert.deepEqual([w.el.open, w.el.shown], [true, 3], "también la segunda vez");
});

test("si el dueño acepta cerrar, la ventana queda cerrada y luego abre con su animación", () => {
  const w = mount({ open: true, onClose: () => w.set({ open: false }) });
  w.browserCloses();
  assert.deepEqual([w.el.open, w.el.shown], [false, 1]);
  w.set({ open: true });
  assert.deepEqual([w.el.open, w.el.shown, w.el.again], [true, 2, false]);
});

test("las portadas apaisadas están marcadas para pedirse más anchas, y solo esas", () => {
  const { imageSize, default: size = imageSize } = createRequire(import.meta.url)("next/dist/compiled/image-size");
  const wide = [...read("data/games.ts").matchAll(/slug:\s*"([^"]+)"[\s\S]*?image:\s*"([^"]+)"/g)]
    .filter(([, , img]) => { const d = size(readFileSync(new URL(`../public${img}`, import.meta.url))); return d.width > d.height; }).map(([, slug]) => slug);
  const marked = [...read("components/ui/GameCard.tsx").match(/WIDE = new Set\(\[(.*?)\]\)/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(marked.sort(), wide.sort());
});
