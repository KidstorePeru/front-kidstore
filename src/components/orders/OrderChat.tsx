"use client";
// Chat del pedido en "Mi pedido" (solo pedidos con comprobante). Los mensajes llegan al
// instante: la consulta espera en el servidor hasta que haya novedades (máx. 25 s) y se repite.
// El botón 🔒 envía el acceso a la cuenta por un canal aparte: se guarda cifrado, solo lo ve el
// asesor y se borra solo al terminar el pedido (o a las 24 h).
import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, ImagePlus, Loader2, Lock, SendHorizontal, ShieldCheck, X } from "lucide-react";
import { api } from "@/lib/api";
import { prepareProof } from "@/lib/paymentProof";
import {
  type ChatMessage, type ChatOrderState, CHAT_MAX_TEXT, chatTime, lastId, mergeMessages, statusLine,
} from "@/lib/orderChat";
import { useChatScroll } from "@/lib/useChatScroll";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

interface ChatResponse {
  success: boolean;
  messages: ChatMessage[];
  order: ChatOrderState;
  seenByAdmin: number;
  canWrite: boolean;
  canSendAccess: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function OrderChat({ token, EN, onState }: {
  token: string;
  EN: boolean;
  /** El chat también trae el estado del pedido: así la página se actualiza al instante. */
  onState: (s: ChatOrderState) => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [info, setInfo] = useState({ seenByAdmin: 0, canWrite: true, canSendAccess: false, status: "" });
  const [offline, setOffline] = useState(false);
  const lastRef = useRef(0);
  const sinceRef = useRef("");
  const onStateRef = useRef(onState);
  useEffect(() => { onStateRef.current = onState; }, [onState]);

  // ── Bucle de lectura ────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    let quick = true; // la próxima consulta no espera (primera carga o al volver a la pestaña)
    const base = `/orders/track/${encodeURIComponent(token)}/messages`;

    (async () => {
      let fails = 0;
      while (alive) {
        ctrl = new AbortController();
        const visible = document.visibilityState === "visible";
        const qs = new URLSearchParams({ after: String(lastRef.current), seen: visible ? "1" : "0" });
        if (!quick) {
          qs.set("wait", "1");
          if (sinceRef.current) qs.set("since", sinceRef.current);
        }
        const { data, status } = await api<ChatResponse>(`${base}?${qs}`, { signal: ctrl.signal, cache: "no-store" });
        if (!alive) return;
        if (data?.success) {
          fails = 0;
          quick = false;
          setOffline(false);
          if (data.messages.length) {
            setMessages((prev) => mergeMessages(prev, data.messages));
            lastRef.current = Math.max(lastRef.current, lastId(data.messages));
          }
          sinceRef.current = data.order.updatedAt;
          setInfo({ seenByAdmin: data.seenByAdmin, canWrite: data.canWrite, canSendAccess: data.canSendAccess, status: data.order.status });
          onStateRef.current(data.order);
          setLoaded(true);
        } else if (status === 404) {
          setLoaded(true);
          return;
        } else if (ctrl.signal.aborted) {
          quick = true; // se cortó a propósito (volvió a la pestaña): consulta inmediata
        } else {
          fails += 1;
          if (fails >= 2) setOffline(true);
          await sleep(Math.min(20_000, 1500 * fails));
        }
      }
    })();

    // Al volver a la pestaña: marcar como visto enseguida.
    const onVisible = () => { if (document.visibilityState === "visible") ctrl?.abort(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { alive = false; ctrl?.abort(); document.removeEventListener("visibilitychange", onVisible); };
  }, [token]);

  // ── Aviso en el título si llega un mensaje con la pestaña en segundo plano ──
  const seenCountRef = useRef(0);
  useEffect(() => {
    const fromAdmin = messages.filter((m) => m.from === "admin").length;
    if (document.visibilityState === "visible" || seenCountRef.current === 0) { seenCountRef.current = fromAdmin; return; }
    const unread = fromAdmin - seenCountRef.current;
    if (unread > 0) document.title = `(${unread}) ${EN ? "New message" : "Mensaje nuevo"} — KidStore`;
  }, [messages, EN]);
  useEffect(() => {
    const original = document.title;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      document.title = original;
      seenCountRef.current = 0;
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => { document.removeEventListener("visibilitychange", onVisible); document.title = original; };
  }, []);

  // ── Scroll al final cuando llegan mensajes ──────────────────
  const listRef = useRef<HTMLDivElement>(null);
  const [pending, setPending] = useState<{ key: number; text: string; image?: string }[]>([]);
  useChatScroll(listRef, [messages.length, pending.length, loaded]);

  // ── Envío ──────────────────────────────────────────────────
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [showAccess, setShowAccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const base = `/orders/track/${encodeURIComponent(token)}`;
  // Borradores "Enviando…" que esperan a que su mensaje real llegue por la lectura.
  const pendingIds = useRef(new Map<number, () => void>());

  const post = useCallback(async (body: Record<string, unknown>, preview: { text: string; image?: string }) => {
    const key = Date.now() + Math.random();
    setPending((p) => [...p, { key, ...preview }]);
    setError("");
    const { data, error: err } = await api<{ success: boolean; id: number }>(`${base}/messages`, {
      method: "POST",
      body: JSON.stringify(body),
    });
    if (!data?.success) {
      setError(err || (EN ? "Couldn't send. Try again." : "No se pudo enviar. Inténtalo de nuevo."));
      setPending((p) => p.filter((x) => x.key !== key));
      return false;
    }
    // Se quita el borrador cuando el mensaje real aparece en la lista.
    const id = data.id;
    const drop = () => setPending((p) => p.filter((x) => x.key !== key));
    if (lastRef.current >= id) {
      drop();
    } else {
      pendingIds.current.set(id, drop);
      setTimeout(drop, 8000); // por si la lectura tarda: no dejar el borrador para siempre
    }
    return true;
  }, [base, EN]);

  useEffect(() => {
    for (const [id, drop] of pendingIds.current) {
      if (lastRef.current >= id) { drop(); pendingIds.current.delete(id); }
    }
  }, [messages]);

  async function sendText() {
    const t = text.trim();
    if (!t || t.length > CHAT_MAX_TEXT) return;
    setText("");
    const ok = await post({ text: t }, { text: t });
    if (!ok) setText(t);
  }

  async function sendImage(file: File) {
    setError("");
    try {
      const prepared = await prepareProof(file);
      await post({ image: { data: prepared.data } }, { text: "", image: prepared.preview });
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(code === "not-image" ? (EN ? "Only images can be sent." : "Solo se pueden enviar imágenes.")
        : code === "too-big" ? (EN ? "The image is too big." : "La imagen es demasiado grande.")
        : (EN ? "We couldn't read that image." : "No pudimos leer esa imagen."));
    }
  }

  const accessSent = messages.some((m) => m.kind === "access" && m.accessAvailable);
  const lastCustomer = [...messages].reverse().find((m) => m.from === "customer");

  return (
    <section id="chat" className="rounded-2xl overflow-hidden flex flex-col" style={{ background:"var(--card)", border:"1px solid var(--border)" }}>
      <header className="px-5 py-3.5 flex items-center gap-3" style={{ borderBottom:"1px solid var(--border)" }}>
        <span className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-black flex-shrink-0"
          style={{ background:"var(--primary)", color:"var(--on-primary)" }}>KS</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold leading-tight" style={{ color:"var(--text)" }}>{EN ? "Chat with KidStore" : "Chat con KidStore"}</h2>
          <p className="text-[11px] leading-snug" style={{ color:"var(--text-subtle)" }}>
            {offline ? (EN ? "Reconnecting…" : "Reconectando…")
              : EN ? "We reply here. If you close the page, we'll email you." : "Te respondemos aquí. Si cierras la página, te avisamos por correo."}
          </p>
        </div>
      </header>

      <div ref={listRef} className="px-3 sm:px-4 py-4 space-y-2.5 overflow-y-auto" style={{ height:"min(460px, 60vh)", background:"var(--bg)" }}>
        {!loaded && (
          <div className="h-full flex items-center justify-center"><Loader2 size={20} className="animate-spin" style={{ color:"var(--text-subtle)" }} /></div>
        )}
        {messages.map((m) => (
          <Bubble key={m.id} m={m} EN={EN} token={token}
            seen={m.id === lastCustomer?.id && info.seenByAdmin >= m.id} />
        ))}
        {pending.map((p) => (
          <div key={p.key} className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl rounded-br-md px-3.5 py-2 text-sm opacity-60"
              style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL) */}
              {p.image ? <img src={p.image} alt="" className="max-h-48 rounded-lg" /> : <span className="whitespace-pre-wrap break-words">{p.text}</span>}
              <span className="block text-[10px] mt-0.5 text-right opacity-80">{EN ? "Sending…" : "Enviando…"}</span>
            </div>
          </div>
        ))}
      </div>

      {info.canSendAccess && info.status === "processing" && !accessSent && !showAccess && (
        <div className="mx-3 sm:mx-4 mt-3 rounded-xl p-3 flex items-center gap-3"
          style={{ background:"rgba(5,150,105,0.08)", border:"1px solid rgba(5,150,105,0.3)" }}>
          <ShieldCheck size={20} className="flex-shrink-0" style={{ color:"#059669" }} />
          <p className="text-xs flex-1" style={{ color:"var(--text)" }}>
            {EN ? "To deliver your order we need to log in to your account. Send us the access with the secure button."
                : "Para entregarte el pedido necesitamos entrar a tu cuenta. Envíanos el acceso con el botón seguro."}
          </p>
        </div>
      )}

      {showAccess && <AccessForm EN={EN} base={base} onClose={() => setShowAccess(false)} />}

      {info.canWrite ? (
        <div className="p-3 sm:p-4 space-y-2" style={{ borderTop: showAccess ? "none" : undefined }}>
          {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
          {info.canSendAccess && !showAccess && (
            <button onClick={() => setShowAccess(true)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold"
              style={{ background:"#059669", color:"#fff" }}>
              <Lock size={15} /> {accessSent ? (EN ? "Send the account access again" : "Volver a enviar el acceso") : (EN ? "Send my account access (secure)" : "Enviar acceso a mi cuenta (seguro)")}
            </button>
          )}
          <div className="flex items-end gap-2">
            <button onClick={() => fileRef.current?.click()} title={EN ? "Send image" : "Enviar imagen"}
              className="w-11 h-11 flex-shrink-0 rounded-xl flex items-center justify-center"
              style={{ border:"1px solid var(--border)", color:"var(--text-muted)", background:"var(--bg)" }}>
              <ImagePlus size={18} />
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) sendImage(f); }} />
            <textarea value={text} rows={1} maxLength={CHAT_MAX_TEXT}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); sendText(); } }}
              placeholder={EN ? "Write a message…" : "Escribe un mensaje…"}
              className="flex-1 min-w-0 resize-none rounded-xl px-3.5 py-2.5 text-sm outline-none max-h-32"
              style={{ background:"var(--bg)", border:"1px solid var(--border)", color:"var(--text)", fieldSizing:"content" } as React.CSSProperties} />
            <button onClick={sendText} disabled={!text.trim()} title={EN ? "Send" : "Enviar"}
              className="w-11 h-11 flex-shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40"
              style={{ background:"var(--primary)", color:"var(--on-primary)" }}>
              <SendHorizontal size={18} />
            </button>
          </div>
          <p className="text-[10px]" style={{ color:"var(--text-subtle)" }}>
            {EN ? "Never type your password in a normal message: use the 🔒 button."
                : "Nunca escribas tu contraseña en un mensaje normal: usa el botón 🔒."}
          </p>
        </div>
      ) : (
        <p className="p-4 text-xs text-center" style={{ color:"var(--text-subtle)" }}>
          {EN ? "This chat is closed." : "Este chat está cerrado."}
        </p>
      )}
    </section>
  );
}

function Bubble({ m, EN, token, seen }: { m: ChatMessage; EN: boolean; token: string; seen: boolean }) {
  if (m.kind === "status") {
    const s = statusLine(m.status, EN);
    const color = s.tone === "ok" ? "#047857" : s.tone === "bad" ? "#B91C1C" : "var(--text-muted)";
    return (
      <div className="flex justify-center py-1">
        <div className="max-w-[90%] text-center rounded-full px-3 py-1 text-[11px] font-semibold"
          style={{ background:"var(--card)", border:"1px solid var(--border)", color }}>
          {s.icon} {s.text}{m.note ? ` — ${m.note}` : ""} <span className="font-normal opacity-70">· {chatTime(m.at, EN)}</span>
        </div>
      </div>
    );
  }

  const mine = m.from === "customer";
  const imgUrl = `${API_URL}/orders/track/${encodeURIComponent(token)}/messages/${m.id}/image`;
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "rounded-br-md" : "rounded-bl-md"}`}
        style={mine ? { background:"var(--primary)", color:"var(--on-primary)" }
                    : { background:"var(--card)", color:"var(--text)", border:"1px solid var(--border)" }}>
        {!mine && <span className="block text-[10px] font-bold mb-0.5" style={{ color:"var(--primary)" }}>KidStore</span>}
        {m.kind === "access" ? (
          <span className="flex items-start gap-2">
            <Lock size={15} className="mt-0.5 flex-shrink-0" />
            <span>
              <strong className="block">{EN ? "Account access sent" : "Acceso a tu cuenta enviado"}</strong>
              <span className="text-xs opacity-85">
                {m.accessAvailable ? (EN ? "Encrypted. It's deleted automatically when your order ends." : "Cifrado. Se borra solo al terminar tu pedido.")
                                   : (EN ? "Already deleted." : "Ya se borró.")}
              </span>
            </span>
          </span>
        ) : m.kind === "image" ? (
          <a href={imgUrl} target="_blank" rel="noopener noreferrer" className="block">
            {m.proof && <span className="block text-[11px] font-semibold mb-1 opacity-90">🧾 {EN ? "Payment proof" : "Comprobante de pago"}</span>}
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada del pedido */}
            <img src={imgUrl} alt={EN ? "Image" : "Imagen"} className="max-h-60 rounded-lg" loading="lazy" />
            {m.text && <span className="block mt-1 whitespace-pre-wrap break-words">{m.text}</span>}
          </a>
        ) : (
          <span className="whitespace-pre-wrap break-words">{m.text}</span>
        )}
        <span className="block text-[10px] mt-0.5 text-right opacity-70">
          {chatTime(m.at, EN)}{seen ? ` · ${EN ? "Seen" : "Visto"} ✓✓` : ""}
        </span>
      </div>
    </div>
  );
}

function AccessForm({ EN, base, onClose }: { EN: boolean; base: string; onClose: () => void }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!login.trim() || !password) return;
    setBusy(true);
    setError("");
    const { data, error: err } = await api<{ success: boolean }>(`${base}/access`, {
      method: "POST",
      body: JSON.stringify({ login: login.trim(), password }),
    });
    setBusy(false);
    if (!data?.success) { setError(err || (EN ? "Couldn't send. Try again." : "No se pudo enviar. Inténtalo de nuevo.")); return; }
    setPassword("");
    onClose();
  }

  const field = { background:"var(--bg)", border:"1px solid var(--border)", color:"var(--text)" };
  return (
    <form onSubmit={submit} autoComplete="off" className="mx-3 sm:mx-4 mt-3 rounded-xl p-4 space-y-3"
      style={{ background:"var(--card)", border:"1.5px solid rgba(5,150,105,0.45)" }}>
      <div className="flex items-start gap-2">
        <Lock size={16} className="mt-0.5 flex-shrink-0" style={{ color:"#059669" }} />
        <div className="flex-1">
          <p className="text-sm font-bold" style={{ color:"var(--text)" }}>{EN ? "Access to your account" : "Acceso a tu cuenta"}</p>
          <p className="text-[11px] leading-snug mt-0.5" style={{ color:"var(--text-muted)" }}>
            {EN ? "It's stored encrypted, only our team sees it and it's deleted automatically when your order ends (max. 24 h). If you get a verification code, send it in the chat."
                : "Se guarda cifrado, solo lo ve nuestro equipo y se borra solo al terminar tu pedido (máx. 24 h). Si te llega un código de verificación, mándalo por el chat."}
          </p>
        </div>
        <button type="button" onClick={onClose} title={EN ? "Close" : "Cerrar"} style={{ color:"var(--text-subtle)" }}><X size={16} /></button>
      </div>
      <label className="block">
        <span className="text-[11px] font-semibold" style={{ color:"var(--text-muted)" }}>{EN ? "Email or username" : "Correo o usuario"}</span>
        <input value={login} onChange={(e) => setLogin(e.target.value)} maxLength={200} autoComplete="off" spellCheck={false}
          name="ks-account-login" className="mt-1 w-full rounded-lg px-3 py-2.5 text-sm outline-none" style={field} />
      </label>
      <label className="block">
        <span className="text-[11px] font-semibold" style={{ color:"var(--text-muted)" }}>{EN ? "Password" : "Contraseña"}</span>
        <span className="mt-1 flex items-center rounded-lg" style={field}>
          <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={200}
            type={show ? "text" : "password"} autoComplete="new-password" name="ks-account-secret" data-1p-ignore data-lpignore="true"
            className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-sm outline-none" style={{ color:"var(--text)" }} />
          <button type="button" onClick={() => setShow((v) => !v)} className="px-3" style={{ color:"var(--text-subtle)" }}
            title={show ? (EN ? "Hide" : "Ocultar") : (EN ? "Show" : "Mostrar")}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </span>
      </label>
      {error && <p className="text-xs" style={{ color:"#DC2626" }}>{error}</p>}
      <button type="submit" disabled={busy || !login.trim() || !password}
        className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50"
        style={{ background:"#059669", color:"#fff" }}>
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />} {EN ? "Send securely" : "Enviar de forma segura"}
      </button>
    </form>
  );
}
