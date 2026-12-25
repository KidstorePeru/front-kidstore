"use client";
// Panel → Entregas automáticas (dic 2026): recargas que se compran solas al proveedor (EyadStore) cuando confirmas el
// pago. Aquí se enciende cada juego, se ve el saldo, lo que cuesta cada recarga y lo que queda de ganancia. Los regalos de
// la tienda de Fortnite los envía otro sistema (tu panel de regalos): GiftsCard.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, CircleCheck, ExternalLink, Info, Loader2, MessageCircle, OctagonPause, Play, RefreshCw, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { catalogPrice } from "@/components/admin/priceCheck";
import { autoIdName, autoLabel, GIFT_PLATFORMS, type GiftInfo, isGiftRow, retryAuto, type AutoStatus } from "@/lib/autoOrders";
import { tone, toneBox, type Tone } from "@/lib/tones";
import { adminFetch, RELOAD_EVENT } from "./panel/api";
import { ask, snack } from "./panel/ask";
import GiftsCard from "./GiftsCard";
import { sendGift } from "./giftActions";
import { Tag } from "./panel/status";
import { LoadError, Loading, Switch } from "./panel/ui";

interface Pack { id: string; name: string; price_usd: number; available: boolean }
interface Product { slug: string; label: string; saved: { id: string; name: string } | null; changed: boolean; suggested: string | null }
interface Game { id: string; name: string; on: boolean; loading: boolean; error: string | null; pricesAt: number | null; packs: Pack[]; products: Product[] }
interface Settings { paused: boolean; rate: number; minMargin: number; dailyLimitUsd: number; lowBalanceUsd: number }
interface Recent {
  id: string; game: string; dbId: string; orderId: string; orderStatus: string; customer: string | null; product: string; unit: number; quantity: number;
  uid: string | null; server: string | null; player: string | null; pack: string | null; status: AutoStatus; reason: string | null;
  charged: number | null; max: number; reference: string; supplierId: string | null; simulated: boolean; createdAt: string; last: boolean;
  gift?: GiftInfo | null; // regalo de la tienda de Fortnite
  closed?: boolean; // el pedido se entregó o reembolsó después de pedirla: se decide en su chat
}
interface Data {
  success: boolean; mode: "off" | "sim" | "live"; settings: Settings; balance: number | null; balanceError: string | null; spentToday: number;
  games: Game[]; recent: Recent[]; error?: string;
}

const usd = (n: number) => `$${n.toFixed(2)}`;
const time = (iso: string) => new Date(iso).toLocaleString("es-PE", { timeZone: "America/Lima", hourCycle: "h23", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function send(url: string, method: "PUT" | "POST", body?: unknown): Promise<true | string> {
  try {
    const res = await adminFetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
    const json = await res.json().catch(() => null);
    return res.ok && json?.success ? true : typeof json?.error === "string" ? json.error : `No se pudo guardar (error ${res.status}).`;
  } catch {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
}

type Msg = { text: string; ok: boolean } | null;
const Note = ({ msg }: { msg: Msg }) => msg && (
  <p role="status" className="flex gap-2.5 break-words rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed" style={toneBox(msg.ok ? "ok" : "danger")}>
    {msg.ok ? <CircleCheck size={17} aria-hidden className="mt-0.5 flex-shrink-0" /> : <TriangleAlert size={17} aria-hidden className="mt-0.5 flex-shrink-0" />}<span className="min-w-0 text-ink">{msg.text}</span>
  </p>
);

export default function TabEntregas({ onOpenChat }: { onOpenChat: (dbId: string) => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [tested, setTested] = useState<Msg>(null);
  const hasData = useRef(false);
  const seq = useRef(0); // solo cuenta la última lectura pedida: una vieja que llega tarde no pisa un cambio recién hecho

  const load = useCallback(async (fresh = false) => {
    const mine = ++seq.current;
    try {
      const res = await adminFetch(`/api/admin-auto${fresh ? "?fresh=1" : ""}`);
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
    setBusy(key);
    const r = await send(url, "PUT", body);
    if (r === true) {
      setData((d) => d && apply(d));
      window.dispatchEvent(new Event(RELOAD_EVENT)); // cambia qué se comprará solo al confirmar cada pago
    }
    setBusy(null);
    snack(r === true ? { text: done, ok: true } : { text: r, ok: false });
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
      const res = await adminFetch("/api/admin-auto/test", { method: "POST" });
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
    const gift = isGiftRow(r);
    if (!(await ask(gift ? { title: `¿Enviar ahora «${r.product}» del pedido #${r.orderId}?`, body: "Si ya se lo enviaste a mano, cancela: le llegaría dos veces.", confirm: "Enviar ahora" }
      : { title: `¿Comprar ahora «${r.product}» del pedido #${r.orderId}?`, body: "Si ya la hiciste a mano, cancela: el cliente la recibiría dos veces.", confirm: "Comprar ahora" }))) return;
    setBusy(r.id);
    const x = await (gift ? sendGift : retryAuto)(r.dbId, { row: Number(r.id) }); // solo esta
    setBusy(null);
    snack(x.error ? { text: `Pedido #${r.orderId}: ${x.error}`, ok: false } : { text: `Pedido #${r.orderId}: se está intentando otra vez.`, ok: true });
    void load();
  }

  if (!data) return error ? <div className="mx-auto max-w-3xl"><LoadError what="las entregas automáticas" onRetry={() => void load(true)} /><p className="mt-3 text-center text-[13px] text-subtle">{error}</p></div> : <Loading label="Cargando las entregas automáticas…" n={4} h={110} />;
  const { mode, settings, balance } = data;
  const low = balance != null && balance < settings.lowBalanceUsd, on = data.games.filter((g) => g.on).length;
  const state: { text: string; tone: Tone } = mode === "off" ? { text: "Falta la clave del proveedor", tone: "gray" } : settings.paused ? { text: "En pausa", tone: "warn" }
    : on ? { text: "Funcionando", tone: "ok" } : { text: "Listas, con todos los juegos apagados", tone: "gray" };

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      <section className="panel p-4 lg:p-5">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
          <div className="min-w-0 flex-1 basis-[26rem]">
            <div className="flex flex-wrap items-center gap-2"><span className="pill py-1.5 text-[13px]" style={tone(state.tone)}><span aria-hidden className="h-2 w-2 rounded-full bg-current" /> {state.text}</span>
              {mode === "sim" && <Tag t="info">PRUEBA: no se compra nada de verdad</Tag>}</div>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted">
              {mode === "off"
                ? "Mientras tanto las recargas se entregan a mano, como siempre. Se activan al poner la clave de EyadStore (EYAD_STORE_KEY) en las variables de Railway."
                : "Cuando confirmas el pago, la recarga se compra sola con tu saldo de EyadStore y, al llegar, el pedido pasa a Entregado y se le avisa al cliente. Si algo no cuadra, no se compra y te avisa para hacerlo a mano."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {mode !== "off" && (
              <button type="button" onClick={() => void testBuying()} disabled={testing} title="No compra ni cobra nada" className="btn btn-secondary btn-sm max-sm:min-h-11">
                {testing ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <ShieldCheck size={15} aria-hidden />} Probar permiso de compra
              </button>
            )}
            {mode !== "off" && (
              <button type="button" disabled={busy !== null} onClick={() => void saveSettings("pause", { paused: !settings.paused }, settings.paused ? "Reanudadas: los próximos pagos que confirmes se entregan solos." : "En pausa: no saldrá ninguna compra nueva. Las que ya se enviaron terminan igual.")}
                className={`btn btn-sm max-sm:min-h-11 ${settings.paused ? "btn-success" : "btn-danger-soft"}`}>
                {busy === "pause" ? <Loader2 size={15} aria-hidden className="animate-spin" /> : settings.paused ? <Play size={15} aria-hidden /> : <OctagonPause size={15} aria-hidden />}
                {settings.paused ? "Reanudar" : "Pausar todo"}
              </button>
            )}
          </div>
        </div>
        {mode !== "off" && (
          <div className="mt-5 grid gap-x-8 gap-y-5 border-t border-line-soft pt-5 sm:grid-cols-2">
            <div>
              <p className="flex items-center gap-1.5 text-[13px] text-muted">Saldo en EyadStore
                <button type="button" aria-label="Leer el saldo y los precios otra vez" title="Leer el saldo y los precios otra vez" disabled={busy !== null} onClick={async () => { setBusy("fresh"); await load(true); setBusy(null); }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-subtle hover:bg-card-hover hover:text-ink"><RefreshCw size={15} aria-hidden className={busy === "fresh" ? "animate-spin" : ""} /></button></p>
              <p className={`text-[28px] font-bold leading-tight tracking-tight ${low ? "text-warn" : "text-ink"}`}>{balance == null ? "—" : usd(balance)}</p>
              <p className="mt-1 text-[13px] text-muted">
                {data.balanceError ?? (low ? "Poco saldo: recarga para que no se detengan las entregas." : `Te avisamos si baja de ${usd(settings.lowBalanceUsd)}.`)}{" "}
                {mode === "live" && <a href="https://reseller.eyadstore.gg/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-2">Abrir EyadStore <ExternalLink size={13} aria-hidden /></a>}
              </p>
            </div>
            <div>
              <p className="flex min-h-9 items-center text-[13px] text-muted">Gastado hoy</p>
              <p className="text-[28px] font-bold leading-tight tracking-tight text-ink">{usd(data.spentToday)} <span className="text-base font-semibold text-muted">de {usd(settings.dailyLimitUsd)}</span></p>
              <div aria-hidden className="mt-2.5 h-2 overflow-hidden rounded-full bg-sunken">
                <div className="h-full rounded-full bg-primary" style={{ width: `${settings.dailyLimitUsd > 0 ? Math.min(100, (data.spentToday / settings.dailyLimitUsd) * 100) : 100}%` }} />
              </div>
            </div>
          </div>
        )}
        {(tested || error) && <div className="mt-4 space-y-2"><Note msg={tested} />{error && <Note msg={{ text: error, ok: false }} />}</div>}
      </section>

      <GiftsCard />

      {mode !== "off" && (
        <section aria-labelledby="juegos-auto">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2"><h2 id="juegos-auto" className="text-lg font-bold text-ink">Juegos</h2><p className="text-[13px] text-muted">{on} de {data.games.length} encendidos</p></div>
          <div className="space-y-3">
            {data.games.map((g) => (
              <GameCard key={g.id} game={g} settings={settings} busy={busy !== null} balance={balance} spentToday={data.spentToday}
                onSave={(body, done) => run(`game-${g.id}`, `/api/admin-auto/games/${g.id}`, body, done, (d) => ({ ...d, games: d.games.map((x) => (x.id === g.id ? applyGame(x, body) : x)) }))} />
            ))}
          </div>
        </section>
      )}

      {mode !== "off" && <SettingsCard key={[settings.rate, settings.minMargin, settings.dailyLimitUsd, settings.lowBalanceUsd].join("|")} settings={settings} busy={busy !== null}
        onSave={(body) => saveSettings("settings", body, "Ajustes guardados.")} />}

      <section className="panel overflow-hidden">
        <h2 className="border-b border-line-soft px-4 py-4 text-base font-bold text-ink lg:px-5">Últimas entregas automáticas</h2>
        {!data.recent.length ? <p className="px-5 py-8 text-center text-sm text-muted">Aún no hay ninguna. Saldrán aquí en cuanto confirmes el pago de algo que se entregue solo.</p> : (
          <ul className="divide-y divide-line-soft">
            {data.recent.map((r) => {
              const canRetry = r.last && r.orderStatus === "processing" && (r.status === "held" || r.status === "failed") && !r.closed && !r.gift?.low; // «Enviar igual» se decide en su chat
              const label = autoLabel({ ...r, id: Number(r.id), at: r.createdAt, since: r.createdAt, item: 0 }), gift = isGiftRow(r);
              return (
                <li key={r.id} className="flex flex-wrap items-start gap-x-5 gap-y-3 px-4 py-3.5 text-[13px] text-muted lg:px-5">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5"><b className="text-sm text-ink">{r.product}{r.quantity > 1 ? ` (${r.unit} de ${r.quantity})` : ""}</b><Tag t={label.tone}>{label.text}</Tag>{r.simulated && <Tag t="info">Prueba</Tag>}</p>
                    <p className="mt-1">#{r.orderId} · {r.customer ?? "Cliente"} · {time(r.createdAt)}{r.charged != null && r.status !== "failed" ? <> · <b className="text-ink">{usd(r.charged)}</b></> : null}</p>
                    {(r.uid || (r.player && r.player !== r.uid)) && <p className="mt-0.5 break-words">{r.uid ? <>{autoIdName(r.game).short} <b className="text-ink">{r.uid}</b>{r.server ? ` (${gift ? GIFT_PLATFORMS.find((p) => p.id === r.server)?.label ?? r.server : r.server})` : ""}</> : null}{r.player && r.player !== r.uid ? ` · ${r.player}` : null}</p>}
                    {r.reason && <p className="mt-1 text-ink">{r.reason}</p>}
                    {gift ? r.status !== "queued" && <p className="mt-1 break-all text-xs text-subtle">En tu panel de regalos: pedido {r.reference}</p> : (r.status === "processing" || r.status === "sending" || r.status === "failed") && (
                      <p className="mt-1 break-all text-xs text-subtle">Para soporte de EyadStore: {r.supplierId ? `${r.supplierId} · ` : ""}{r.reference}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {canRetry && (
                      <button type="button" disabled={busy !== null} onClick={() => void retry(r)} className="btn btn-soft btn-sm max-sm:min-h-11">
                        {busy === r.id ? <Loader2 size={15} aria-hidden className="animate-spin" /> : <RotateCcw size={15} aria-hidden />} Reintentar
                      </button>
                    )}
                    <button type="button" onClick={() => onOpenChat(r.dbId)} className="btn btn-secondary btn-sm max-sm:min-h-11"><MessageCircle size={15} aria-hidden /> Chat</button>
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
  const canSave = dirty && ready && (g.on || !fresh);
  const shown = all ? lines : lines.filter((l) => l.look || picked.includes(l.p.slug));
  const toReview = lines.filter((l) => l.look).length;
  // Productos sin paquete para los que el proveedor tiene uno igual (p. ej. cantidades nuevas): se eligen de una vez.
  const free = lines.filter((l) => !l.pack && !l.p.changed && l.p.suggested && !(l.p.slug in edits));
  const gains = works.map((l) => Math.round((l.gain! / l.price!) * 100));
  // Lo que se puede gastar ahora: el saldo o lo que queda del tope de hoy, lo que sea menos.
  const left = Math.max(0, settings.dailyLimitUsd - spentToday), budget = Math.min(balance ?? Infinity, left);
  const over = g.on ? works.filter((l) => l.pack!.price_usd > budget).length : 0;

  async function save(on?: boolean) {
    const body = { ...(on !== undefined ? { on } : {}), ...(dirty && on !== false ? { packs: Object.fromEntries(touched.map((p) => [p.slug, pickOf(p)])) } : {}) };
    // Estrenar un juego guarda la propuesta entera: se enseña qué paquete va con cada producto antes de encender.
    if (on && fresh) setAll(true);
    const pairs = fresh && lines.length <= 12 ? `\n\n${lines.map((l) => `${l.p.label} → ${l.pack ? `${l.pack.name} (${usd(l.pack.price_usd)})` : "a mano"}`).join("\n")}` : "";
    if (on && !(await ask({ title: `¿Encender las entregas automáticas de ${g.name}?`, confirm: "Encender", tone: "success", body: `Desde ahora, al confirmar un pago de estos ${count} productos, la recarga se compra sola con tu saldo. Revisa que cada producto tenga el paquete correcto.${pairs}` }))) return;
    const ok = await onSave(body, on === undefined ? `Paquetes de ${g.name} guardados.` : on ? `${g.name}: encendido.` : `${g.name}: apagado. Sus pedidos se entregan a mano.`);
    if (ok && on !== false) { setEdits({}); setPicked([]); } // al apagar no se guardan los paquetes: lo elegido sigue en pantalla
  }

  return (
    <section className="panel overflow-hidden">
      <div className="flex items-center gap-3 py-2.5 pl-4 pr-2 lg:pl-5">
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-center gap-2 text-[15px] font-bold text-ink">{g.name} <Tag t={g.on ? "ok" : "gray"}>{g.on ? "Encendido" : "Apagado"}</Tag></h3>
          {ready && (
            <p className="mt-0.5 text-[13px] text-muted">
              <b className="text-ink">{works.length} de {g.products.length}</b> productos {g.on ? "se entregan" : "se entregarían"} solos{gains.length ? ` · ganancia del ${Math.min(...gains)} % al ${Math.max(...gains)} %` : ""}
            </p>
          )}
        </div>
        <Switch on={g.on} busy={busy} disabled={!g.on && (!ready || !count)} onClick={() => void save(!g.on)} label={`Entregas automáticas de ${g.name}`} />
      </div>

      {!ready ? (
        <p className={`flex items-center gap-2 px-4 pb-4 text-[13px] lg:px-5 ${g.error ? "text-danger" : "text-muted"}`}>
          {g.error ?? <><Loader2 size={15} aria-hidden className="animate-spin" /> Leyendo los precios del proveedor (puede tardar un minuto)…</>}
        </p>
      ) : (
        <div className="space-y-3 px-4 pb-4 lg:px-5">
          {free.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3.5 py-2.5 text-[13px]" style={toneBox("warn")}>
              <p className="min-w-0 flex-1 basis-56 text-ink">{free.length === 1 ? `«${free[0].p.label}» no tiene paquete` : `${free.length} productos no tienen paquete`}: si los compran, no se entregan solos.</p>
              <button type="button" disabled={busy} onClick={() => setEdits((prev) => ({ ...prev, ...Object.fromEntries(free.map((l) => [l.p.slug, l.p.suggested])) }))} className="btn btn-secondary btn-sm max-sm:min-h-11">
                {free.length === 1 ? "Elegir el que corresponde" : "Elegir los que corresponden"}
              </button>
            </div>
          )}
          {!all && toReview > 0 && <p className="flex items-center gap-2 text-[13px] font-semibold text-warn"><TriangleAlert size={16} aria-hidden /> {toReview === 1 ? "Revisa este producto:" : `Revisa estos ${toReview} productos:`}</p>}
          {shown.length > 0 && (
            <ul className="divide-y divide-line-soft border-y border-line-soft">
              <li aria-hidden className="hidden grid-cols-[1.3fr_90px_2fr_110px_120px] gap-4 py-2 text-xs font-semibold text-subtle md:grid">
                <span>Tu producto</span><span className="text-right">Tu precio</span><span>Paquete de EyadStore</span><span className="text-right">Costo</span><span className="text-right">Ganancia</span>
              </li>
              {shown.map(({ p, id, pack, price, cost, gain, blocked }) => (
                <li key={p.slug} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 py-3 text-[13px] text-muted md:grid-cols-[1.3fr_90px_2fr_110px_120px] md:py-2">
                  <span className="font-semibold text-ink">{p.label}</span>
                  <span className="text-right tabular-nums">{price == null ? "—" : `S/ ${price.toFixed(2)}`}</span>
                  <span className="col-span-2 min-w-0 md:col-span-1">
                    <select value={id ?? ""} disabled={busy} aria-label={`Paquete de EyadStore para ${p.label}`}
                      onChange={(e) => { setEdits((prev) => ({ ...prev, [p.slug]: e.target.value || null })); setPicked((prev) => [...prev, p.slug]); }}
                      className={`field min-h-11 py-2 md:min-h-10 md:text-[13px] ${p.changed && !(p.slug in edits) ? "!border-[var(--warn)]" : ""}`}>
                      <option value="">No se entrega solo (a mano)</option>
                      {packs.map((x) => <option key={x.id} value={x.id}>{x.name} · {usd(x.price_usd)}{x.available ? "" : " (agotado ahora)"}</option>)}
                    </select>
                    {p.changed && <span className="mt-1 block text-[13px] text-warn">«{p.saved?.name}» cambió en EyadStore: elige otra vez y guarda.</span>}
                  </span>
                  <span className="tabular-nums md:text-right">{pack ? <><span className="md:hidden">Cuesta </span>{usd(pack.price_usd)} <span className="whitespace-nowrap text-xs text-subtle md:block">≈ S/ {cost!.toFixed(2)}</span></> : <span className="max-md:hidden">—</span>}</span>
                  <span className={`text-right font-bold tabular-nums ${gain == null ? "text-subtle" : blocked ? "text-danger" : gain / price! < 0.1 ? "text-warn" : "text-ok"}`}>
                    {gain == null ? <span className="max-md:hidden">—</span> : blocked ? <>No se compra <span className="block text-xs font-semibold">ganancia menor al {Math.round(settings.minMargin * 100)} %</span></>
                      : <><span className="font-normal text-muted md:hidden">Ganas </span>S/ {gain.toFixed(2)} <span className="text-xs">({Math.round((gain / price!) * 100)} %)</span></>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="btn btn-ghost btn-sm -ml-3 max-sm:min-h-11">
              {all ? "Ocultar los productos" : `Ver los ${g.products.length} productos`} <ChevronDown size={16} aria-hidden className={`transition-transform ${all ? "rotate-180" : ""}`} />
            </button>
            {canSave && (
              <span className="ml-auto flex flex-wrap items-center gap-3 text-[13px] text-muted">
                {unsaved === 1 ? "1 cambio sin guardar" : `${unsaved} cambios sin guardar`}
                <button type="button" disabled={busy} onClick={() => void save()} className="btn btn-primary btn-sm max-sm:min-h-11">Guardar paquetes</button>
              </span>
            )}
          </div>
          {over > 0 && (
            <p className="flex gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px]" style={toneBox("warn")}>
              <Info size={17} aria-hidden className="mt-0.5 flex-shrink-0" /><span className="text-ink">Ahora mismo no alcanza para {over === works.length ? "ninguno" : `${over} de ${works.length}`}: {balance != null && balance <= left
                ? `tienes ${usd(balance)} de saldo` : `quedan ${usd(left)} del gasto máximo de hoy`}. Si te compran uno de esos, no se compra solo y te avisa.</span>
            </p>
          )}
          {g.error && <p className="text-[13px] font-semibold text-warn">Ahora no se pudo leer el catálogo: {g.error} Estos son los últimos precios leídos y pueden haber cambiado.</p>}
          {all && g.pricesAt && <p className="text-xs text-subtle">Precios de EyadStore leídos {readAt(g.pricesAt)}. Si al comprar cuesta más de lo permitido, no se compra y te avisa.</p>}
        </div>
      )}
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
    <section className="panel p-4 lg:p-5">
      <h2 className="text-base font-bold text-ink">Ajustes de seguridad</h2>
      <div className="mt-4 grid gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map((r) => (
          <label key={r.k} className="block">
            <span className="field-label">{r.label} ({r.unit})</span>
            <input inputMode="decimal" value={v[r.k]} onChange={(e) => setV((p) => ({ ...p, [r.k]: e.target.value }))} className="field" />
            <span className="field-help block">{r.help}</span>
          </label>
        ))}
      </div>
      <button type="button" disabled={busy || !dirty || !valid} onClick={() => void onSave(next)} className="btn btn-primary mt-4 max-sm:w-full">Guardar ajustes</button>
    </section>
  );
}
