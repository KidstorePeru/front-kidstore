"use client";
// "Mi pedido" → avisos en este dispositivo: pago confirmado, mensajes del equipo, entrega. Llegan aunque el cliente cierre
// la página. Si no los activa (o su navegador no puede), igual le avisamos por correo.
import { useEffect, useState, type ReactNode } from "react";
import { Bell, BellRing, Loader2, Share, SquarePlus } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { api } from "@/lib/api";
import { devicePushState, subscribeDevice, type PushState } from "@/lib/push";

const flagKey = (token: string) => `kidstore_push_${token.slice(0, 16)}`;
const laterKey = (token: string) => `kidstore_push_later_${token.slice(0, 16)}`;
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* modo privado */ } },
};

export function useOrderPush(token: string, EN: boolean) {
  const [state, setState] = useState<PushState | "loading">("loading");
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [later, setLater] = useState(false);
  const base = `/orders/track/${encodeURIComponent(token)}/push`;
  const lang = EN ? "EN" : "ES";

  useEffect(() => {
    let alive = true;
    (async () => {
      const [dev, key] = await Promise.all([
        devicePushState().catch(() => ({ state: "unsupported" as PushState, sub: null })),
        api<{ publicKey: string | null }>("/push/key"),
      ]);
      if (!alive) return;
      const pk = key.data?.publicKey ?? null;
      setPublicKey(pk);
      setLater(store.get(laterKey(token)) === "1");
      let st = dev.state;
      if (st === "on" && store.get(flagKey(token)) !== "1") st = "off"; // activó avisos de otro pedido, no de este
      if (st === "on" && dev.sub && pk) {
        setEndpoint(dev.sub.endpoint);
        // Se renueva en el servidor (por si la olvidó).
        const r = await api(base, { method: "POST", body: JSON.stringify({ subscription: dev.sub.toJSON(), lang }) });
        if (!alive) return;
        if (!r.data) st = "off";
      }
      setState(st);
    })();
    return () => { alive = false; };
  }, [token, base, lang]);

  async function enable() {
    if (!publicKey) return;
    setBusy(true); setError("");
    try {
      const sub = await subscribeDevice(publicKey);
      const { data, error: err } = await api(base, { method: "POST", body: JSON.stringify({ subscription: sub.toJSON(), lang }) });
      if (!data) throw new Error(err || "save");
      store.set(flagKey(token), "1");
      setEndpoint(sub.endpoint);
      setState("on");
    } catch (e) {
      const m = e instanceof Error ? e.message : "";
      if (m === "denied") setState("denied");
      else if (m !== "dismissed") setError(EN ? "We couldn't turn on notifications. We'll keep you posted by email." : "No se pudieron activar los avisos. Igual te avisamos por correo.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    await api(`${base}/off`, { method: "POST", body: JSON.stringify({ endpoint }) });
    store.del(flagKey(token));
    setState("off");
    setBusy(false);
  }

  // Sin avisos posibles (navegador antiguo, servidor sin configurar): solo correo, sin ruido.
  return {
    state: publicKey ? state : ("unsupported" as const), busy, error, later, enable, disable,
    postpone: () => { store.set(laterKey(token), "1"); setLater(true); },
  };
}
export type OrderPush = ReturnType<typeof useOrderPush>;

/** ¿Todavía se le pueden ofrecer los avisos? */
export const canAskPush = (p: OrderPush) => p.state === "off" || p.state === "ios-install";

function EnableButton({ push, EN, className }: { push: OrderPush; EN: boolean; className: string }) {
  const [guide, setGuide] = useState(false);
  const ios = push.state === "ios-install";
  return (
    <>
      <button type="button" onClick={ios ? () => setGuide(true) : push.enable} disabled={push.busy} className={`btn ${className}`}>
        {push.busy ? <Loader2 size={17} aria-hidden className="animate-spin" /> : <Bell size={17} aria-hidden />}
        {ios ? (EN ? "Get notifications on my iPhone" : "Recibir avisos en mi iPhone") : (EN ? "Turn on notifications" : "Activar avisos")}
      </button>
      {ios && <IphoneGuide open={guide} onClose={() => setGuide(false)} EN={EN} />}
    </>
  );
}

/** Dentro de «qué sigue», cuando solo toca esperar: es el mejor momento para ofrecerlos. */
export function PushAsk({ push, EN }: { push: OrderPush; EN: boolean }) {
  if (!canAskPush(push) || push.later) return null;
  return (
    <div>
      <EnableButton push={push} EN={EN} className="btn-soft w-full" />
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-[13px] leading-snug text-muted">{EN ? "Even if you close this page." : "Te llegan aunque cierres esta página."}</p>
        <button type="button" onClick={push.postpone} className="min-h-11 text-[13px] font-semibold text-muted underline underline-offset-4 lg:min-h-9">{EN ? "Not now" : "Ahora no"}</button>
      </div>
      {push.error && <p role="alert" className="mt-1.5 text-[13px] font-semibold text-danger">{push.error}</p>}
    </div>
  );
}

/** En la columna de datos del pedido: activar, desactivar o por qué no se puede. */
export function PushSettings({ push, EN }: { push: OrderPush; EN: boolean }) {
  if (push.state === "on") {
    return (
      <div className="flex items-center gap-3">
        <p className="flex min-w-0 flex-1 items-center gap-2 text-sm text-ink"><BellRing size={17} aria-hidden className="flex-shrink-0 text-ok" /> {EN ? "On for this device." : "Activados en este dispositivo."}</p>
        <button type="button" onClick={push.disable} disabled={push.busy} className="btn btn-ghost btn-sm min-h-11 flex-shrink-0">{EN ? "Turn off" : "Desactivar"}</button>
      </div>
    );
  }
  if (push.state === "denied") {
    return (
      <p className="text-sm leading-relaxed text-muted">
        {EN ? "Notifications are blocked for this site in your browser. We'll keep you posted by email."
            : "Tienes los avisos de esta web bloqueados en tu navegador. Te avisamos por correo."}
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-muted">
        {EN ? "We'll notify you when we confirm your payment, message you or deliver your order, even if you close this page."
            : "Te avisamos cuando confirmemos tu pago, te escribamos o entreguemos tu pedido, aunque cierres esta página."}
      </p>
      <EnableButton push={push} EN={EN} className="btn-secondary w-full" />
      {push.error && <p role="alert" className="text-[13px] font-semibold text-danger">{push.error}</p>}
    </div>
  );
}

/** iPhone y iPad solo dejan avisar a las webs agregadas a la pantalla de inicio: se explica en 3 pasos. */
function IphoneGuide({ open, onClose, EN }: { open: boolean; onClose: () => void; EN: boolean }) {
  const steps: { icon: ReactNode; title: string; text: string }[] = [
    { icon: <Share size={20} aria-hidden />, title: EN ? "Tap Share" : "Toca «Compartir»",
      text: EN ? "It's the square with an arrow, in your browser's bar. If you don't see it, it's inside the menu with the three dots."
               : "Es el cuadrado con una flecha, en la barra del navegador. Si no lo ves, está dentro del menú de los tres puntos." },
    { icon: <SquarePlus size={20} aria-hidden />, title: EN ? "Choose \"Add to Home Screen\"" : "Elige «Agregar a inicio»",
      text: EN ? "You may need to scroll down the list. Then tap \"Add\"." : "Quizá debas bajar en la lista. Luego toca «Agregar»." },
    { icon: <Bell size={20} aria-hidden />, title: EN ? "Open KidStore from the new icon" : "Abre KidStore desde el icono nuevo",
      text: EN ? "Your order opens. Tap \"Turn on notifications\" and allow them." : "Se abre tu pedido. Toca «Activar avisos» y dale a «Permitir»." },
  ];
  return (
    <Dialog open={open} onClose={onClose} variant="sheet" width={420} closeOnBack title={EN ? "Notifications on your iPhone" : "Avisos en tu iPhone"} closeLabel={EN ? "Close" : "Cerrar"}
      footer={<button type="button" onClick={onClose} className="btn btn-primary w-full">{EN ? "Got it" : "Entendido"}</button>}>
      <p className="mb-5 text-sm leading-relaxed text-muted">
        {EN ? "The iPhone only lets a website send notifications if it's on your home screen. It takes three taps:"
            : "El iPhone solo deja que una web te avise si está en tu pantalla de inicio. Son tres toques:"}
      </p>
      <ol className="space-y-5">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3.5">
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">{s.icon}</span>
            <span className="min-w-0 flex-1">
              <strong className="block text-[15px] leading-snug text-ink">{i + 1}. {s.title}</strong>
              <span className="mt-0.5 block text-sm leading-relaxed text-muted">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-5 rounded-xl bg-sunken p-3 text-[13px] leading-relaxed text-muted">{EN ? "Don't want to? No problem: we'll keep you posted by email." : "¿Prefieres no hacerlo? No pasa nada: igual te avisamos por correo."}</p>
    </Dialog>
  );
}
