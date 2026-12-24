// El botón «atrás» del celular cierra lo que está abierto encima (menú, carrito, pago, chat…) en vez de salir de la página:
// mientras está abierto ocupa un paso del historial. Al cerrarse lo devuelve, salvo que se esté yendo a otra página: volver
// atrás cancelaría ese cambio, así que la página nueva ocupa ese mismo paso.
// Quien avisa de que empieza un cambio de página es src/instrumentation-client.ts.

type NavType = "push" | "replace" | "traverse";
interface StepState { ksDialog?: string }

let leaving: string | null = null; // desde qué dirección se está saliendo
let last: NavType | null = null;
let returning = 0; // cuándo se pidió devolver un paso (el navegador tarda un instante)
let patched: History["pushState"] | null = null;

const state = () => window.history.state as StepState | null;

/** Empieza un cambio de página (enlace, router.push o «atrás»). */
export function noteNavigation(url: string, type: NavType) {
  last = type;
  leaving = type !== "traverse" && new URL(url, window.location.href).href !== window.location.href ? window.location.href : null;
}
/** ¿A la página que se ve se llegó con «atrás» o «adelante»? */
export const cameBack = () => last === "traverse";

/** Una página nueva abierta desde una ventana toma su paso, en vez de sumar otro (habría que tocar «atrás» dos veces). */
function reuseStep() {
  if (window.history.pushState === patched) return;
  const push = window.history.pushState;
  patched = function (this: History, data: unknown, unused: string, url?: string | URL | null) {
    if (url != null && state()?.ksDialog) window.history.replaceState(data, unused, url);
    else push.call(window.history, data, unused, url);
  };
  window.history.pushState = patched;
}

/** Ocupa un paso del historial; `onBack` se llama si la persona vuelve atrás. Devuelve cómo soltarlo al cerrar. */
export function holdBackStep(onBack: () => void): () => void {
  const mark = `${Math.round(performance.now())}-${Math.random().toString(36).slice(2, 8)}`;
  let pushed = false, timer = 0;
  const onPop = () => {
    // Se cerró otra ventana que estaba encima: el paso actual sigue siendo el de esta.
    if (state()?.ksDialog === mark) return;
    window.removeEventListener("popstate", onPop);
    pushed = false;
    onBack();
  };
  const take = () => {
    // Otra ventana acaba de cerrarse y su paso aún no se devolvió: se espera, o se devolvería el de esta.
    if (returning && performance.now() - returning < 800) { timer = window.setTimeout(take, 30); return; }
    reuseStep();
    window.history.pushState({ ...window.history.state, ksDialog: mark }, "");
    pushed = true;
    window.addEventListener("popstate", onPop);
  };
  timer = window.setTimeout(take, 60);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("popstate", onPop);
    if (!pushed || state()?.ksDialog !== mark || leaving === window.location.href) return;
    returning = performance.now();
    window.addEventListener("popstate", () => { returning = 0; }, { once: true });
    window.history.back();
  };
}
