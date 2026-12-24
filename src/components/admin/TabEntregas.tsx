"use client";
// Panel → Entregas automáticas (dic 2026): recargas que se compran solas al proveedor (EyadStore) cuando confirmas el
// pago. Aquí se enciende cada juego, se ve el saldo, lo que cuesta cada recarga y lo que queda de ganancia.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Loader2, MessageCircle, OctagonPause, Play, RefreshCw, ShieldCheck, RotateCcw, Wallet, Zap } from "lucide-react";
import { catalogPrice } from "@/components/admin/priceCheck";
import { AUTO_LABEL, autoIdName, retryAuto, type AutoStatus } from "@/lib/autoOrders";

interface Pack { id: string; name: string; price_usd: number; available: boolean }
interface Product { slug: string; label: string; saved: { id: string; name: string } | null; changed: boolean; suggested: string | null }
interface Game { id: string; name: string; on: boolean; loading: boolean; error: string | null; pricesAt: number | null; packs: Pack[]; products: Product[] }
interface Settings { paused: boolean; rate: number; minMargin: number; dailyLimitUsd: number; lowBalanceUsd: number }
interface Recent {
  id: string; game: string; dbId: string; orderId: string; orderStatus: string; customer: string | null; product: string; unit: number; quantity: number;
  uid: string | null; server: string | null; player: string | null; pack: string | null; status: AutoStatus; reason: string | null;
  charged: number | null; max: number; reference: string; supplierId: string | null; simulated: boolean; createdAt: string; last: boolean;
  closed?: boolean; // el pedido se entregó o reembolsó después de pedirla: se decide en su chat
}
interface Data {
  success: boolean; mode: "off" | "sim" | "live"; settings: Settings; balance: number | null; balanceError: string | null; spentToday: number;
  games: Game[]; recent: Recent[]; error?: string;
}

const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16 };
const dim = "rgba(255,255,255,0.65)";
const field = { background: "#181924", border: "1px solid rgba(255,255,255,0.14)", color: "#fff" };
const usd = (n: number) => `$${n.toFixed(2)}`;
const time = (iso: string) => new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", hourCycle: "h23", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function send(url: string, method: "PUT" | "POST", body?: unknown): Promise<true | string> {
  try {
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const json = await res.json().catch(() => null);
    return res.ok && json?.success ? true : typeof json?.error === "string" ? json.error : `No se pudo guardar (error ${res.status}).`;
  } catch {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
}

type Msg = { text: string; ok: boolean } | null;
const Note = ({ msg }: { msg: Msg }) => msg && (
  <p role="status" className="text-[13px] px-3 py-2 rounded-lg break-words"
    style={{ background: msg.ok ? "rgba(74,222,128,0.1)" : "rgba(239,68,68,0.1)", color: msg.ok ? "#4ADE80" : "#FCA5A5" }}>{msg.text}</p>
);

export default function TabEntregas({ onOpenChat }: { onOpenChat: (dbId: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [tested, setTested] = useState<Msg>(null);
  const hasData = useRef(false);
  const seq = useRef(0); // solo cuenta la última lectura pedida: una vieja que llega tarde no pisa un cambio recién hecho

  const load = useCallback(async (fresh = false) => {
    const mine = ++seq.current;
    try {
      const res = await fetch(`/api/admin-auto${fresh ? "?fresh=1" : ""}`, { cache: "no-store" });
      const json = (await res.json()) as Data;
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      if (mine !== seq.current) return;
      hasData.current = true;
      setData(json); setError(null);
    } catch (err) {
      if (mine === seq.current && (!hasData.current || fresh)) setError(err instanceof Error ? err.message : "No se pudo leer.");
    }
  }, []);

  // Mientras se leen los precios o hay compras en marcha se refresca seguido; si no, cada 20 s.
  const active = !!data && (data.games.some((g) => g.loading) || data.recent.some((r) => ["queued", "sending", "processing"].includes(r.status)));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load() espera al servidor antes de tocar el estado
    void load();
    const iv = setInterval(() => { if (document.visibilityState === "visible") void load(); }, active ? 3_000 : 20_000);
    return () => clearInterval(iv);
  }, [load, active]);

  // El cambio se ve en cuanto el servidor lo guarda, sin esperar a que EyadStore responda el saldo o los precios.
  async function run(key: string, url: string, body: unknown, done: string, apply: (d: Data) => Data) {
    setBusy(key); setMsg(null);
    const r = await send(url, "PUT", body);
    if (r === true) setData((d) => d && apply(d));
    setBusy(null);
    setMsg(r === true ? { text: done, ok: true } : { text: r, ok: false });
    void load();
    return r === true;
  }
  const saveSettings = (key: string, body: Partial<Settings>, done: string) =>
    run(key, "/api/admin-auto", body, done, (d) => ({ ...d, settings: { ...d.settings, ...body } }));
  /** ¿EyadStore nos deja comprar? Lo prueba el servidor de la tienda con una compra vacía, que no puede comprar nada.
   *  Con su propio estado: «Pausar todo» sigue disponible mientras espera. */
  async function testBuying() {
    setTesting(true); setTested(null);
    let out: Msg;
    try {
      const res = await fetch("/api/admin-auto/test", { method: "POST" });
      const r = (await res.json()) as { success?: boolean; state?: "open" | "refused" | "unsure"; reason?: string; ip?: string; locked?: boolean; simulated?: boolean; error?: string };
      if (!res.ok || !r.success) out = { ok: false, text: r.error || `No se pudo probar (error ${res.status}).` };
      else {
        const pre = r.simulated ? "PRUEBA, no se consultó a EyadStore. " : "";
        out = r.state === "open"
          ? { ok: true, text: `${pre}EyadStore no está bloqueando a nuestro servidor. Eso no asegura que acepte una recarga concreta: si rechaza alguna, el pedido dirá por qué. No se compró ni se cobró nada.` }
          : r.state === "refused"
            ? { ok: false, text: `${pre}${r.reason ?? "EyadStore no nos deja comprar."}${r.ip ? ` Dirección (IP) de nuestro servidor, por si te la piden: ${r.ip}${r.locked ? " (tu cuenta tiene encendido el candado de IP)" : ""}.` : ""} No se cobró nada. Haz a mano solo las recargas que digan «No se compró»: las que digan «Comprando» o «Recargando» todavía pueden llegar solas.` }
            : { ok: false, text: `${pre}No se pudo saber si nos deja comprar. ${r.reason ?? ""} Prueba otra vez en unos minutos. No se cobró nada.` };
      }
    } catch {
      out = { ok: false, text: "No se pudo conectar con el servidor. Inténtalo de nuevo." };
    }
    setTesting(false); setTested(out);
  }
  async function retry(r: Recent) {
    if (!window.confirm(`¿Comprar ahora «${r.product}» del pedido #${r.orderId}?\n\nSi ya la hiciste a mano, cancela: el cliente la recibiría dos veces.`)) return;
    setBusy(r.id); setMsg(null);
    const x = await retryAuto(r.dbId, { row: Number(r.id) }); // solo esta recarga
    setBusy(null);
    setMsg(x.error ? { text: `Pedido #${r.orderId}: ${x.error}`, ok: false } : { text: `Pedido #${r.orderId}: se está intentando otra vez.`, ok: true });
    void load();
  }

  if (!data) {
    return error
      ? <div className="p-5 space-y-3 max-w-3xl" style={card}><Note msg={{ text: error, ok: false }} />
          <button onClick={() => void load(true)} className="text-xs font-semibold px-3 py-2 rounded-lg" style={{ ...field }}>Reintentar</button></div>
      : <div className="p-10 flex justify-center"><Loader2 className="animate-spin" style={{ color: dim }} /></div>;
  }
  const { mode, settings, balance } = data;
  const low = balance != null && balance < settings.lowBalanceUsd;

  return (
    <div className="space-y-4 max-w-5xl">
      {/* Estado */}
      <section className="p-5 space-y-4" style={card}>
        <div className="flex items-start gap-3 flex-wrap">
          <div className="flex-1 min-w-[220px]">
            <h2 className="text-lg font-black text-white flex items-center gap-2"><Zap size={18} style={{ color: "#FBBF24" }} />
              {mode === "off" ? "Apagadas: falta la clave del proveedor" : settings.paused ? "En pausa" : data.games.some((g) => g.on) ? "Funcionando" : "Listas, con todos los juegos apagados"}
              {mode === "sim" && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(96,165,250,0.16)", color: "#93C5FD" }}>PRUEBA: no se compra nada de verdad</span>}
            </h2>
            <p className="text-[13px] mt-1 leading-relaxed" style={{ color: dim }}>
              {mode === "off"
                ? "Mientras tanto todo se entrega a mano, como siempre. Se activan al poner la clave de EyadStore (EYAD_STORE_KEY) en las variables de Railway."
                : "Cuando confirmas el pago, la recarga se compra sola con tu saldo de EyadStore y, al llegar, el pedido pasa a Entregado y se le avisa al cliente. Si algo no cuadra, no se compra y te avisa para hacerlo a mano."}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={async () => { setBusy("fresh"); await load(true); setBusy(null); }} disabled={busy !== null}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg hover:opacity-80 disabled:opacity-50"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.8)" }}>
              <RefreshCw size={12} className={busy === "fresh" ? "animate-spin" : ""} /> Actualizar
            </button>
            {mode !== "off" && (
              <button onClick={() => void testBuying()} disabled={testing} title="No compra ni cobra nada"
                className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg hover:opacity-80 disabled:opacity-50"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.8)" }}>
                {testing ? <Loader2 size={12} className="animate-spin" /> : <ShieldCheck size={12} />} Probar permiso de compra
              </button>
            )}
            {mode !== "off" && (
              <button disabled={busy !== null} onClick={() => void saveSettings("pause", { paused: !settings.paused }, settings.paused ? "Reanudadas: los próximos pagos que confirmes se entregan solos." : "En pausa: no saldrá ninguna compra nueva. Las que ya se enviaron terminan igual.")}
                className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50"
                style={settings.paused ? { background: "#22C55E", color: "#04261a" } : { background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.35)", color: "#FCA5A5" }}>
                {busy === "pause" ? <Loader2 size={13} className="animate-spin" /> : settings.paused ? <Play size={13} /> : <OctagonPause size={13} />}
                {settings.paused ? "Reanudar" : "Pausar todo"}
              </button>
            )}
          </div>
        </div>
        {mode !== "off" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl p-4" style={{ background: "rgba(0,0,0,0.25)", border: `1px solid ${low ? "rgba(251,191,36,0.5)" : "rgba(255,255,255,0.06)"}` }}>
              <p className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5" style={{ color: dim }}><Wallet size={13} /> Saldo en EyadStore</p>
              <p className="text-2xl font-black mt-1" style={{ color: low ? "#FBBF24" : "#4ADE80" }}>{balance == null ? "—" : usd(balance)}</p>
              <p className="text-[12px]" style={{ color: dim }}>
                {data.balanceError ?? (low ? "Poco saldo: recarga para que no se detengan las entregas." : `Te avisamos si baja de ${usd(settings.lowBalanceUsd)}.`)}{" "}
                {mode === "live" && <a href="https://reseller.eyadstore.gg/" target="_blank" rel="noopener noreferrer" className="underline inline-flex items-center gap-1">Abrir EyadStore <ExternalLink size={11} /></a>}
              </p>
            </div>
            <div className="rounded-xl p-4" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: dim }}>Gastado hoy</p>
              <p className="text-2xl font-black mt-1 text-white">{usd(data.spentToday)} <span className="text-[14px] font-bold" style={{ color: dim }}>de {usd(settings.dailyLimitUsd)}</span></p>
              <div className="h-1.5 rounded-full mt-2 overflow-hidden" style={{ background: "rgba(255,255,255,0.1)" }}>
                <div className="h-full rounded-full" style={{ width: `${settings.dailyLimitUsd > 0 ? Math.min(100, (data.spentToday / settings.dailyLimitUsd) * 100) : 100}%`, background: "#AA91FF" }} />
              </div>
            </div>
          </div>
        )}
        <Note msg={tested} />
        <Note msg={msg ?? (error ? { text: error, ok: false } : null)} />
      </section>

      {mode !== "off" && data.games.map((g) => (
        <GameCard key={g.id} game={g} settings={settings} busy={busy !== null} balance={balance} spentToday={data.spentToday}
          onSave={(body, done) => run(`game-${g.id}`, `/api/admin-auto/games/${g.id}`, body, done, (d) => ({ ...d, games: d.games.map((x) => (x.id === g.id ? applyGame(x, body) : x)) }))} />
      ))}

      {mode !== "off" && <SettingsCard key={[settings.rate, settings.minMargin, settings.dailyLimitUsd, settings.lowBalanceUsd].join("|")} settings={settings} busy={busy !== null}
        onSave={(body) => saveSettings("settings", body, "Ajustes guardados.")} />}

      {/* Últimas compras */}
      <section className="p-5" style={card}>
        <h2 className="text-[15px] font-black text-white">Últimas recargas automáticas</h2>
        {!data.recent.length ? <p className="text-[13px] mt-2" style={{ color: dim }}>Aún no hay ninguna.</p> : (
          <ul className="mt-3 space-y-2">
            {data.recent.map((r) => {
              const l = AUTO_LABEL[r.status];
              const canRetry = r.last && r.orderStatus === "processing" && (r.status === "held" || r.status === "failed") && !r.closed;
              return (
                <li key={r.id} className="rounded-xl px-3.5 py-3 text-[13px] flex gap-3 flex-wrap items-start" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.8)" }}>
                  <div className="flex-1 min-w-[230px]">
                    <p><b className="text-white">#{r.orderId}</b> · {r.product}{r.quantity > 1 ? ` (${r.unit} de ${r.quantity})` : ""} · {r.customer ?? "Cliente"} <span style={{ color: dim }}>· {time(r.createdAt)}</span></p>
                    <p className="mt-0.5"><b style={{ color: l.color }}>{l.text}</b>
                      {r.charged != null && r.status !== "failed" ? <> · {usd(r.charged)}</> : null}
                      {r.uid ? <> · {autoIdName(r.game).short} {r.uid}{r.server ? ` (${r.server})` : ""}</> : null}{r.player && r.player !== r.uid ? <> · {r.player}</> : null}
                      {r.simulated ? <span style={{ color: "#93C5FD" }}> · prueba</span> : null}</p>
                    {r.reason && <p className="mt-0.5" style={{ color: dim }}>{r.reason}</p>}
                    {(r.status === "processing" || r.status === "sending" || r.status === "failed") && (
                      <p className="mt-0.5 text-[11px] break-all" style={{ color: "rgba(255,255,255,0.55)" }}>Para soporte de EyadStore: {r.supplierId ? `${r.supplierId} · ` : ""}{r.reference}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {canRetry && (
                      <button disabled={busy !== null} onClick={() => void retry(r)} className="inline-flex items-center gap-1.5 text-[12px] font-bold px-2.5 py-1.5 rounded-lg disabled:opacity-50"
                        style={{ background: "rgba(251,191,36,0.14)", border: "1px solid rgba(251,191,36,0.4)", color: "#FDE68A" }}>
                        {busy === r.id ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Reintentar
                      </button>
                    )}
                    <button onClick={() => onOpenChat(r.dbId)} className="inline-flex items-center gap-1.5 text-[12px] font-bold px-2.5 py-1.5 rounded-lg"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", color: "#fff" }}><MessageCircle size={13} /> Chat</button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Cómo queda un juego después de guardar (hasta que llega la lectura del servidor). */
function applyGame(g: Game, body: { on?: boolean; packs?: Record<string, string | null> }): Game {
  return {
    ...g, on: body.on ?? g.on,
    products: g.products.map((p) => {
      if (!body.packs || !(p.slug in body.packs)) return p;
      const pack = g.packs.find((x) => x.id === body.packs![p.slug]);
      return { ...p, saved: pack ? { id: pack.id, name: pack.name } : null, changed: false };
    }),
  };
}

const MANY = 12; // con más productos que estos, la lista va plegada y solo salen los que hay que mirar

/** Un juego: encendido y qué paquete del proveedor corresponde a cada producto, con su costo y ganancia. */
function GameCard({ game: g, settings, busy, balance, spentToday, onSave }: {
  game: Game; settings: Settings; busy: boolean; balance: number | null; spentToday: number; onSave: (body: { on?: boolean; packs?: Record<string, string | null> }, done: string) => Promise<boolean>;
}) {
  // Lo elegido en pantalla: lo que cambió el admin → lo guardado → la propuesta (solo si nunca se guardó nada).
  const [edits, setEdits] = useState<Record<string, string | null>>({});
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<string[]>([]); // elegidos a mano: siguen a la vista hasta guardar, aunque la lista esté plegada
  const fresh = g.products.every((p) => !p.saved);
  const pickOf = (p: Product) => (p.slug in edits ? edits[p.slug] : p.changed ? null : p.saved?.id ?? (fresh ? p.suggested : null));
  // Un paquete que «cambió en EyadStore» no se toca hasta que el admin elija otro: así su aviso no desaparece solo.
  const touched = g.products.filter((p) => !(p.changed && !(p.slug in edits)));
  const dirty = touched.some((p) => p.changed || pickOf(p) !== (p.saved?.id ?? null)); // el mismo paquete con otro nombre también se guarda
  // eslint-disable-next-line react-hooks/purity -- precio de catálogo de hoy: basta con el del momento de abrir
  const prices = useMemo(() => Object.fromEntries(g.products.map((p) => [p.slug, catalogPrice({ slug: p.slug, name: p.label, price: 0, quantity: 1 }, Date.now())])), [g.products]);
  const packs = useMemo(() => [...g.packs].sort((a, b) => a.price_usd - b.price_usd), [g.packs]);
  const ready = g.packs.length > 0;
  const count = g.products.filter((p) => pickOf(p)).length;
  const lineOf = (p: Product, id: string | null) => {
    const pack = g.packs.find((x) => x.id === id) ?? null, price = prices[p.slug];
    const cost = pack ? pack.price_usd * settings.rate : null;
    const gain = price != null && cost != null ? price - cost : null;
    const max = price != null ? Math.floor((price / settings.rate) * (1 - settings.minMargin) * 100) / 100 : null;
    const blocked = pack != null && max != null && pack.price_usd > max;
    return { p, id, pack, price, cost, gain, blocked, works: !!pack && !blocked && pack.available, look: blocked || (p.changed && !(p.slug in edits)) || (!!pack && !pack.available) };
  };
  const lines = g.products.map((p) => lineOf(p, pickOf(p)));
  // Encendido: lo que de verdad se compra solo ahora es lo guardado, no lo elegido en pantalla.
  const works = (g.on ? g.products.map((p) => lineOf(p, p.changed ? null : p.saved?.id ?? null)) : lines).filter((l) => l.works);
  const unsaved = touched.filter((p) => p.changed || pickOf(p) !== (p.saved?.id ?? null)).length;
  const long = g.products.length > MANY;
  const canSave = dirty && ready && (g.on || !fresh);
  const shown = !long || all ? lines : lines.filter((l) => l.look || picked.includes(l.p.slug));
  const toReview = lines.filter((l) => l.look).length;
  // Productos sin paquete para los que el proveedor tiene uno igual (p. ej. cantidades nuevas): se eligen de una vez.
  const free = lines.filter((l) => !l.pack && !l.p.changed && l.p.suggested && !(l.p.slug in edits));
  const gains = works.map((l) => Math.round((l.gain! / l.price!) * 100));
  // Lo que se puede gastar ahora: el saldo o lo que queda del tope de hoy, lo que sea menos.
  const left = Math.max(0, settings.dailyLimitUsd - spentToday), budget = Math.min(balance ?? Infinity, left);
  const over = g.on ? works.filter((l) => l.pack!.price_usd > budget).length : 0;

  async function save(on?: boolean) {
    const body = { ...(on !== undefined ? { on } : {}), ...(dirty && on !== false ? { packs: Object.fromEntries(touched.map((p) => [p.slug, pickOf(p)])) } : {}) };
    if (on && !window.confirm(`¿Encender las entregas automáticas de ${g.name}?\n\nDesde ahora, al confirmar un pago de estos ${count} productos, la recarga se compra sola con tu saldo. Revisa que cada producto tenga el paquete correcto.`)) return;
    const ok = await onSave(body, on === undefined ? `Paquetes de ${g.name} guardados.` : on ? `${g.name}: encendido.` : `${g.name}: apagado. Sus pedidos se entregan a mano.`);
    if (ok && on !== false) { setEdits({}); setPicked([]); } // al apagar no se guardan los paquetes: lo elegido sigue en pantalla
  }

  return (
    <section className="p-5 space-y-3" style={{ ...card, ...(g.on ? { border: "1px solid rgba(74,222,128,0.35)" } : {}) }}>
      <div className="flex items-center gap-3 flex-wrap">
        <h2 className="text-[15px] font-black text-white">{g.name}</h2>
        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full" style={g.on ? { background: "rgba(74,222,128,0.14)", color: "#4ADE80" } : { background: "rgba(255,255,255,0.08)", color: dim }}>{g.on ? "Encendido" : "Apagado"}</span>
        <div className="ml-auto flex gap-2">
          {canSave && !long && (
            <button disabled={busy} onClick={() => void save()} className="text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50" style={{ background: "#AA91FF", color: "#17122b" }}>Guardar paquetes</button>
          )}
          <button disabled={busy || (!g.on && (!ready || !count))} role="switch" aria-checked={g.on} aria-label={`Entregas automáticas de ${g.name}`} onClick={() => void save(!g.on)}
            className="text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50"
            style={g.on ? { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "#fff" } : { background: "#22C55E", color: "#04261a" }}>
            {g.on ? "Apagar" : "Encender"}
          </button>
        </div>
      </div>
      {!ready ? (
        <p className="text-[13px] flex items-center gap-2" style={{ color: g.error ? "#FCA5A5" : dim }}>
          {g.error ?? <><Loader2 size={14} className="animate-spin" /> Leyendo los precios del proveedor (puede tardar un minuto)…</>}
        </p>
      ) : (
        <>
        {long && (
          <div className="flex items-center gap-x-3 gap-y-2 flex-wrap text-[13px]" style={{ color: "rgba(255,255,255,0.85)" }}>
            <p className="flex-1 min-w-[220px]">
              <b className="text-white">{works.length} de {g.products.length}</b> productos {g.on ? "se entregan" : "se entregarían"} solos
              {gains.length ? <> · ganancia del {Math.min(...gains)} % al {Math.max(...gains)} %</> : null}
              {!all && toReview ? <span style={{ color: "#FBBF24" }}> · {toReview === 1 ? "revisa este" : `revisa estos ${toReview}`}:</span> : null}
            </p>
            <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="text-xs font-semibold px-3 py-2 rounded-lg"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "#fff" }}>
              {all ? "Ocultar la lista" : `Ver los ${g.products.length} productos`}
            </button>
          </div>
        )}
        {long && canSave && (
          <div className="flex items-center gap-x-3 gap-y-2 flex-wrap rounded-xl px-3 py-2 text-[13px]" style={{ background: "rgba(170,145,255,0.1)", border: "1px solid rgba(170,145,255,0.35)", color: "#DDD3FF" }}>
            <p className="flex-1 min-w-[220px]">{unsaved === 1 ? "1 cambio sin guardar" : `${unsaved} cambios sin guardar`}: todavía no se {unsaved === 1 ? "usa" : "usan"}.</p>
            <button type="button" disabled={busy} onClick={() => void save()} className="text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50" style={{ background: "#AA91FF", color: "#17122b" }}>Guardar paquetes</button>
          </div>
        )}
        {free.length > 0 && (
          <div className="flex items-center gap-x-3 gap-y-2 flex-wrap rounded-xl px-3 py-2 text-[13px]" style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.3)", color: "#FDE68A" }}>
            <p className="flex-1 min-w-[220px]">{free.length === 1 ? `«${free[0].p.label}» no tiene paquete` : `${free.length} productos no tienen paquete`}: si los compran, no se entregan solos.</p>
            <button type="button" disabled={busy} onClick={() => setEdits((prev) => ({ ...prev, ...Object.fromEntries(free.map((l) => [l.p.slug, l.p.suggested])) }))}
              className="text-xs font-bold px-3 py-2 rounded-lg disabled:opacity-50" style={{ background: "rgba(251,191,36,0.16)", border: "1px solid rgba(251,191,36,0.4)", color: "#FDE68A" }}>
              {free.length === 1 ? "Elegir el que corresponde" : "Elegir los que corresponden"}
            </button>
          </div>
        )}
        {shown.length > 0 && <ul className="space-y-1.5">
          <li className="hidden md:grid grid-cols-[1.2fr_0.7fr_2fr_0.8fr_1fr] gap-3 px-3 text-[11px] font-bold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.55)" }}>
            <span>Tu producto</span><span>Tu precio</span><span>Paquete de EyadStore</span><span>Costo</span><span>Ganancia</span>
          </li>
          {shown.map(({ p, id, pack, price, cost, gain, blocked }) => {
            return (
              <li key={p.slug} className="grid grid-cols-2 md:grid-cols-[1.2fr_0.7fr_2fr_0.8fr_1fr] gap-x-3 gap-y-1.5 items-center rounded-xl px-3 py-2 text-[13px]"
                style={{ background: "rgba(255,255,255,0.03)", color: "rgba(255,255,255,0.85)" }}>
                <span className="font-semibold text-white">{p.label}</span>
                <span className="text-right md:text-left">{price == null ? "—" : `S/ ${price.toFixed(2)}`}</span>
                <span className="col-span-2 md:col-span-1 min-w-0">
                  <select value={id ?? ""} disabled={busy} aria-label={`Paquete de EyadStore para ${p.label}`}
                    onChange={(e) => { setEdits((prev) => ({ ...prev, [p.slug]: e.target.value || null })); setPicked((prev) => [...prev, p.slug]); }}
                    className="w-full h-9 px-2 rounded-lg text-[13px]" style={{ ...field, ...(p.changed && !(p.slug in edits) ? { border: "1px solid #FBBF24" } : {}) }}>
                    <option value="">No se entrega solo (a mano)</option>
                    {packs.map((x) => <option key={x.id} value={x.id}>{x.name} · {usd(x.price_usd)}{x.available ? "" : " (agotado ahora)"}</option>)}
                  </select>
                  {p.changed && <span className="block text-[11px] mt-0.5" style={{ color: "#FBBF24" }}>«{p.saved?.name}» cambió en EyadStore: elige otra vez y guarda.</span>}
                </span>
                <span>{pack ? <>{usd(pack.price_usd)} <span className="text-[11px] whitespace-nowrap md:block" style={{ color: dim }}>≈ S/ {cost!.toFixed(2)}</span></> : "—"}</span>
                <span className="text-right md:text-left font-bold" style={{ color: gain == null ? dim : blocked ? "#FCA5A5" : gain / price! < 0.1 ? "#FBBF24" : "#4ADE80" }}>
                  {gain == null ? "—" : blocked ? <>No se compra <span className="block text-[11px] font-semibold">ganancia menor al {Math.round(settings.minMargin * 100)} %</span></>
                    : <>S/ {gain.toFixed(2)} <span className="text-[11px]">({Math.round((gain / price!) * 100)} %)</span></>}
                </span>
              </li>
            );
          })}
        </ul>}
        {over > 0 && (
          <p className="text-[12px]" style={{ color: "#FDE68A" }}>
            Ahora mismo no alcanza para {over === works.length ? "ninguno" : `${over} de ${works.length}`}: {balance != null && balance <= left
              ? `tienes ${usd(balance)} de saldo` : `quedan ${usd(left)} del gasto máximo de hoy`}. Si te compran uno de esos, no se compra solo y te avisa.
          </p>
        )}
        </>
      )}
      {ready && g.error && <p className="text-[12px] font-semibold" style={{ color: "#FBBF24" }}>Ahora no se pudo leer el catálogo: {g.error} Estos son los últimos precios leídos y pueden haber cambiado.</p>}
      {ready && g.pricesAt && <p className="text-[11px]" style={{ color: "rgba(255,255,255,0.55)" }}>
        Precios de EyadStore leídos {readAt(g.pricesAt)}. Si al comprar cuesta más de lo permitido, no se compra y te avisa.</p>}
    </section>
  );
}

/** «hoy a las 14:05 h» o «el 21/12 a las 14:05 h» (hora de Lima). */
function readAt(at: number) {
  const part = (d: number | Date, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString("es-PE", { timeZone: "America/Lima", ...o });
  const day = (d: number | Date) => part(d, { day: "2-digit", month: "2-digit" });
  return `${day(at) === day(new Date()) ? "hoy" : `el ${day(at)}`} a las ${part(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} h`;
}

function SettingsCard({ settings: s, busy, onSave }: { settings: Settings; busy: boolean; onSave: (b: Partial<Settings>) => Promise<boolean> }) {
  const [v, setV] = useState({ rate: String(s.rate), minMargin: String(Math.round(s.minMargin * 1000) / 10), dailyLimitUsd: String(s.dailyLimitUsd), lowBalanceUsd: String(s.lowBalanceUsd) });
  const n = (t: string) => (t.trim() === "" ? NaN : Number(t.replace(",", ".")));
  const next = { rate: n(v.rate), minMargin: n(v.minMargin) / 100, dailyLimitUsd: n(v.dailyLimitUsd), lowBalanceUsd: n(v.lowBalanceUsd) };
  const valid = Object.values(next).every(Number.isFinite);
  const dirty = (Object.keys(next) as (keyof typeof next)[]).some((k) => Math.abs(next[k] - s[k]) > 1e-9);
  const rows: { k: keyof typeof v; label: string; unit: string; help: string }[] = [
    { k: "rate", label: "Soles por dólar", unit: "S/", help: "Para calcular el costo. Pon lo que de verdad te cuesta cada dólar de saldo." },
    { k: "minMargin", label: "Ganancia mínima", unit: "%", help: "Si queda menos que esto, no se compra y te avisa." },
    { k: "dailyLimitUsd", label: "Gasto máximo por día", unit: "US$", help: "Al llegar, lo demás se entrega a mano hasta mañana. Una recarga que cueste más que esto nunca se compra sola. Con 0 no se compra nada." },
    { k: "lowBalanceUsd", label: "Avisar con poco saldo", unit: "US$", help: "Te llega un aviso cuando el saldo baja de aquí." },
  ];
  return (
    <section className="p-5 space-y-3" style={card}>
      <h2 className="text-[15px] font-black text-white">Ajustes de seguridad</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((r) => (
          <label key={r.k} className="block text-[13px]" style={{ color: "rgba(255,255,255,0.85)" }}>
            <span className="font-semibold">{r.label} <span style={{ color: dim }}>({r.unit})</span></span>
            <input inputMode="decimal" value={v[r.k]} onChange={(e) => setV((p) => ({ ...p, [r.k]: e.target.value }))} className="mt-1 w-full h-10 px-3 rounded-lg text-[14px]" style={field} />
            <span className="block text-[11.5px] mt-1 leading-snug" style={{ color: dim }}>{r.help}</span>
          </label>
        ))}
      </div>
      <button disabled={busy || !dirty || !valid} onClick={() => void onSave(next)} className="text-xs font-bold px-4 py-2.5 rounded-lg disabled:opacity-40" style={{ background: "#AA91FF", color: "#17122b" }}>Guardar ajustes</button>
    </section>
  );
}
