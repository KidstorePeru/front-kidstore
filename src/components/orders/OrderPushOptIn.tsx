"use client";
// "Mi pedido" → avisos en este dispositivo (dic 2026): pago confirmado, mensajes del equipo, entrega.
// Llegan aunque el cliente cierre la página. Si no los activa (o su navegador no puede), igual le
// avisamos por correo.
import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2, X } from "lucide-react";
import { api } from "@/lib/api";
import { devicePushState, subscribeDevice, type PushState } from "@/lib/push";

const flagKey = (token: string) => `kidstore_push_${token.slice(0, 16)}`;
const laterKey = (token: string) => `kidstore_push_later_${token.slice(0, 16)}`;
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* modo privado */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* modo privado */ } },
};

export default function OrderPushOptIn({ token, EN }: { token: string; EN: boolean }) {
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

  // Sin avisos posibles (navegador, iPhone sin instalar, servidor sin configurar): solo correo, sin ruido.
  if (state === "loading" || state === "unsupported" || state === "ios-install" || !publicKey) return null;

  if (state === "on") {
    return (
      <p className="flex items-center justify-center gap-2 text-xs px-3 py-2 rounded-xl" style={{ background:"var(--card)", border:"1px solid var(--border)", color:"var(--text-muted)" }}>
        <BellRing size={14} style={{ color:"#059669" }} />
        {EN ? "Notifications on for this device." : "Avisos activados en este dispositivo."}
        <button onClick={disable} disabled={busy} className="font-semibold underline underline-offset-2 disabled:opacity-60" style={{ color:"var(--text-muted)" }}>
          {EN ? "Turn off" : "Desactivar"}
        </button>
      </p>
    );
  }
  if (state === "denied") {
    return (
      <p className="text-xs text-center px-3" style={{ color:"var(--text-subtle)" }}>
        {EN ? "Notifications are blocked for this site in your browser. We'll keep you posted by email."
            : "Tienes los avisos de esta web bloqueados en tu navegador. Te avisamos por correo."}
      </p>
    );
  }
  if (later) return null;

  return (
    <section className="rounded-2xl p-4 flex items-start gap-3" style={{ background:"var(--card)", border:"1px solid color-mix(in srgb, var(--primary) 40%, var(--border))" }}>
      <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background:"color-mix(in srgb, var(--primary) 14%, transparent)", color:"var(--primary)" }}>
        <Bell size={19} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold" style={{ color:"var(--text)" }}>
          {EN ? "Get notified on this device" : "¿Te avisamos en este dispositivo?"}
        </p>
        <p className="text-xs mt-0.5 leading-relaxed" style={{ color:"var(--text-muted)" }}>
          {EN ? "We'll notify you when we confirm your payment, message you or deliver your order — even if you close this page."
              : "Te avisamos cuando confirmemos tu pago, te escribamos o entreguemos tu pedido, aunque cierres esta página."}
        </p>
        {error && <p className="text-xs mt-1.5" style={{ color:"#DC2626" }}>{error}</p>}
        <button onClick={enable} disabled={busy}
          className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
          {EN ? "Turn on notifications" : "Activar avisos"}
        </button>
      </div>
      <button onClick={() => { store.set(laterKey(token), "1"); setLater(true); }} aria-label={EN ? "Not now" : "Ahora no"}
        className="flex-shrink-0 p-1 rounded-lg" style={{ color:"var(--text-subtle)" }}>
        <X size={16} />
      </button>
    </section>
  );
}
