"use client";
// Entregas automáticas dentro de un pedido (chat y pestaña Pedidos). Los regalos de la tienda de Fortnite tienen su propia
// caja (GiftBox); aquí, las recargas: cómo va cada una, por qué no salió y qué se puede hacer con ella. Cada botón actúa
// solo sobre SU recarga: las demás pueden haberse hecho ya a mano.
import { VIA_CUENTA, robuxNumber } from "@/data/roblox";
import { useState } from "react";
import { Loader2, TriangleAlert, Zap } from "lucide-react";
import type { ChatOrder } from "@/components/admin/AdminChat";
import { tone, toneBox, type Tone } from "@/lib/tones";
import { itemName } from "./chat/catalog";
import { inTime, recheck, SHORT_MS } from "./chat/net";
import GiftBox from "./GiftBox";
import { ask } from "./panel/ask";
import { AUTO_LABEL, AUTO_SERVERS, AUTO_ZONES, autoIdName, autoReadyText, autoTargetLines, autoValid, correctTarget, isGiftRow, isRunning, isStuck, markAutoManual, moveToAccount, retryAuto, type AutoReply, type AutoRow, type AutoStatus, type AutoTarget } from "@/lib/autoOrders";

const ROW_TONE: Record<AutoStatus, Tone> = {
  queued: "info", sending: "info", processing: "info", completed: "ok", manual: "ok", failed: "danger", held: "warn", cancelled: "gray",
};
const TWICE = "Si ya la hiciste a mano, cancela: el cliente la recibiría dos veces.";
const LATE: AutoReply = { error: "No hubo respuesta a tiempo: no sabemos si se hizo. Espera a ver cómo queda este pedido antes de repetirlo." };
const CLOSED = "Este pedido ya se había entregado o reembolsado antes: cómprala solo si de verdad falta.";
const CLOSED_ROBUX = "Este pedido ya se había entregado o reembolsado antes: revisa primero si los Robux de verdad faltan.";

interface Props { order: ChatOrder; status: string; now: number }
export default function AutoBox(props: Props) {
  return <><GiftBox {...props} /><RechargeBox {...props} /></>;
}

function RechargeBox({ order, status, now }: Props) {
  const rows = (order.auto ?? []).filter((r) => !isGiftRow(r)), gifts = (order.auto ?? []).filter(isGiftRow);
  const targets = (order.autoTargets ?? []).filter((t) => !isGiftRow(t)), mine = { autoTargets: targets };
  // El nombre sale del catálogo, no del que mandó el cliente: aquí se decide qué se compra.
  const items = order.items.map((i) => ({ ...i, name: itemName(i, order.createdAt) }));
  const ready = targets.length;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [fix, setFix] = useState<{ key: string; uid: string; server: string } | null>(null); // corrigiendo un ID: «r12» = de esa recarga · «i34» = de ese producto, aún sin comprar

  const paid = status === "procesando";
  const reopened = !!(order.deliveredAt || order.refundedAt);
  // Pago sin confirmar (o cancelado, que puede volver a pagado): qué se comprará solo y a qué cuenta irá, para corregirlo
  // ANTES (después no se puede deshacer). Lo que ya se entregó o se reembolsó no se compra al confirmar.
  const awaiting = ready > 0 && !reopened && ["verificar", "pendiente", "rechazado", "cancelado"].includes(status);
  const stuck = rows.filter(isStuck), running = rows.some(isRunning);
  /** Pasó a Vía Cuenta: esa compra ya no se puede pedir (el producto del pedido es otro). */
  const moved = (r: AutoRow) => items.some((i) => i.itemId === r.item && !!i.slug && i.slug !== r.product);
  const cancelled = paid && rows.some((r) => r.status === "cancelled" && !moved(r));
  const orphan = !!order.autoOff && running; // enviada, pero sin la clave nadie pregunta cómo va
  // Pagado y con recargas que se pueden comprar solas, pero no se pidió ninguna (p. ej. el juego se encendió después).
  // Recién confirmado aún no se sabe: la recarga se está pidiendo y llega con la siguiente lectura de los pedidos.
  const missing = paid && order.status === "procesando" && ready > 0 && !rows.length
    && now - Date.parse(order.updatedAt ?? order.createdAt) > 10_000;
  // El resto del pedido, que no se compra solo.
  const byHand = paid && rows.length ? items.filter((i) => i.itemId != null && !gifts.some((r) => r.item === i.itemId) && !rows.some((r) => r.item === i.itemId && !moved(r))) : [];
  // Robux con solo el usuario que faltan y no se están comprando: se puede ofrecer cargarlos entrando a su cuenta.
  // (Recién confirmado, sin ninguna pedida todavía, no: la compra está por salir.)
  const movable = paid && order.status === "procesando" && (rows.length > 0 || !ready) ? items.filter((i) => {
    if (!/^usuario-\d+-robux$/.test(i.slug ?? "")) return false;
    const mine = rows.filter((r) => r.item === i.itemId);
    return !mine.some(isRunning) && (!mine.length || mine.some((r) => isStuck(r) || r.status === "cancelled"));
  }) : [];
  const toAccount = movable.length > 0;

  // Por cuenta solo se venden algunas cantidades: con las demás hay que acordar antes cuánto recibe.
  const odd = movable.filter((i) => !VIA_CUENTA.some((p) => i.slug === `usuario-${p.robux}-robux`));

  if (!rows.length && !missing && !toAccount && !awaiting) return null;
  // Los productos que van a la misma cuenta se ven (y se corrigen) juntos.
  const groups = new Map<string, AutoTarget[]>();
  for (const t of awaiting || missing ? targets : []) {
    const k = `${t.game}|${t.uid ?? `?${t.raw}`}|${t.server ?? ""}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const badTarget = [...groups.values()].some(([t]) => !t.uid || t.noServer);
  // Nada se compra ni se va a comprar solo: hay que enviarlos a mano.
  const plain = !rows.length && !missing && !awaiting;
  const main: Tone = plain ? "gray" : stuck.length || cancelled || missing || orphan || badTarget ? "warn" : running || awaiting ? "info" : "ok";

  async function act(what: () => Promise<AutoReply>) {
    setBusy(true); setError(null); setNote(null);
    const r = await what();
    setBusy(false);
    if (r.error) setError(r.error); else setFix(null);
    if (r.note) setNote(r.note);
  }
  const limit = async (p: Promise<AutoReply>) => { const r = await inTime(p, SHORT_MS); if (!r) recheck(order.dbId); return r ?? LATE; };
  /** Una por una, justo las de la lista que aceptó: el pedido puede tener otras anuladas o ya hechas a mano. */
  const retryEach = (list: AutoRow[]) => act(async () => {
    let out: AutoReply = {};
    for (const r of list) { const x = await limit(retryAuto(order.dbId, { row: r.id })); if (x.error) out = x; if (x === LATE) break; }
    return out;
  });

  /** ¿El pedido se entregó o se reembolsó DESPUÉS de pedir esta recarga (y luego se reabrió)? Pudo hacerse a mano. */
  const closed = (r: AutoRow) => [order.deliveredAt, order.refundedAt].some((t) => !!t && Date.parse(t) > Date.parse(r.since));
  /** Siempre pregunta: una recarga que no salió sola pudo hacerse ya a mano, y el proveedor no lo sabe. */
  const buy = (what: string, body: string, confirm = "Sí, comprar ahora") => ask({ title: what, body, confirm });
  const sure = (r: AutoRow) => buy(`¿Comprar ahora «${nameOf(r)}»?`, `${closed(r) ? `${CLOSED} ` : ""}${TWICE}`);

  const hasZone = (game: string) => AUTO_ZONES.includes(game);
  const openFix = (key: string, r: { game: string; uid: string | null; server: string | null }) => { setError(null); setFix({ key, uid: r.uid ?? "", server: (hasZone(r.game) ? r.server : AUTO_SERVERS[r.game]?.find((s) => s.id === r.server)?.label) ?? "" }); };
  const itemOf = (r: AutoRow) => items.find((i) => i.itemId === r.item) ?? items.find((i) => i.slug === r.product);
  const nameOf = (r: AutoRow) => {
    const it = itemOf(r), n = it?.quantity ?? 1;
    // Un problema de toda la línea (ID no válido, demasiadas unidades) se ve en una sola fila, que vale por todas.
    const units = n < 2 ? "" : rows.filter((x) => x.item === r.item).length === 1 ? ` (las ${n} unidades)` : ` (${r.unit} de ${n})`;
    return `${it?.name ?? r.product}${units}`;
  };
  const several = rows.length > 1 || items.length > 1;
  const alone = items.length - Math.max(gifts.length, autoValid({ autoTargets: (order.autoTargets ?? []).filter(isGiftRow) })); // los regalos también salen solos
  const act1 = "btn btn-sm min-h-10 px-3 lg:min-h-9";
  const input = "field h-10 min-h-0 px-3 py-0 lg:h-9";
  const strong = "text-ink", dim = "text-muted";

  const manualButton = (r: AutoRow) => several && (
    <button type="button" disabled={busy} className={`${act1} btn-secondary`}
      onClick={async () => { if (await ask({ title: `¿Ya hiciste a mano «${nameOf(r)}»?`, body: "No se volverá a comprar sola. Si era lo último que faltaba, el pedido pasa a Entregado y se le avisa al cliente.", confirm: "Sí, ya la hice" })) void act(() => limit(markAutoManual(order.dbId, r.id))); }}>Ya la hice a mano</button>
  );
  const actions = "mt-1.5 flex flex-wrap items-center gap-2";

  /** Formulario para corregir el ID (y el servidor, si el juego lo pide). `save` = lo que hace al enviarlo. */
  const fixForm = (game: string, label: string, save: (uid: string, server?: string) => void, hint?: string) => fix && (
    <form className={actions} onSubmit={(e) => { e.preventDefault(); save(fix.uid, fix.server || undefined); }}>
      <input autoFocus inputMode={autoIdName(game).short === "ID" && game !== "stumbleguys" ? "numeric" : "text"} aria-label={`${autoIdName(game).short} correcto`} placeholder={`${autoIdName(game).short} correcto`} value={fix.uid}
        onChange={(e) => setFix({ ...fix, uid: e.target.value })} className={`${input} w-40`} />
      {AUTO_SERVERS[game] && (
        <select aria-label="Servidor del jugador" value={fix.server} onChange={(e) => setFix({ ...fix, server: e.target.value })} className={`${input} w-auto`}>
          <option value="">Servidor…</option>
          {AUTO_SERVERS[game].map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
        </select>
      )}
      {hasZone(game) && (
        <input inputMode="numeric" aria-label="Zone ID correcto" placeholder="Zone ID" value={fix.server}
          onChange={(e) => setFix({ ...fix, server: e.target.value })} className={`${input} w-28`} />
      )}
      <button type="submit" disabled={busy || !fix.uid.trim() || ((!!AUTO_SERVERS[game] || hasZone(game)) && !fix.server.trim())} className={`${act1} btn-primary`}>{label}</button>
      <button type="button" onClick={() => setFix(null)} className={`${act1} btn-ghost`}>Cancelar</button>
      {hint && <span className={`basis-full ${dim}`}>{hint}</span>}
    </form>
  );

  return (
    <div className="space-y-2 rounded-xl px-3 py-2.5 text-[13px] leading-snug" style={{ ...toneBox(main), color: "var(--text-muted)" }}>
      <p className="flex items-center gap-1.5 font-bold text-ink">{plain ? "Robux por usuario" : <><Zap size={15} style={{ color: `var(--${main})` }} aria-hidden /> Entrega automática</>}
        {rows.some((r) => r.simulated) && <span className="pill" style={tone("gray")}>Prueba</span>}
        {busy && <Loader2 size={13} className="animate-spin" aria-label="Guardando" />}
      </p>
      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((r) => {
            const id = autoIdName(r.game);
            const l = orphan && isRunning(r) ? { text: "Enviada, sin confirmar", tone: "warn" as Tone } : { text: AUTO_LABEL[r.status].text, tone: ROW_TONE[r.status] };
            return (
              <li key={r.id}>
                <span className="font-semibold text-ink">{nameOf(r)}</span>
                {": "}<span className="font-bold" style={{ color: `var(--${l.tone})` }}>{l.text}</span>
                {r.uid ? <> · {id.short} <span className="inline-block max-w-full break-all">{r.uid}</span>{hasZone(r.game) && r.server ? ` (${r.server})` : ""}</> : null}
                {r.player && r.player !== r.uid ? <> · jugador <b className={`inline-block max-w-full break-all ${strong}`}>{r.player}</b></> : null}
                {r.status === "completed" && r.charged != null ? <> · costó ${Number(r.charged).toFixed(2)}</> : null}
                {r.reason ? <span className="block">{r.reason}</span> : null}
                {paid && isStuck(r) && (fix?.key === `r${r.id}` ? fixForm(r.game, "Corregir y comprar",
                  async (uid, server) => { if (await sure(r)) void act(() => limit(retryAuto(order.dbId, { row: r.id, uid, ...(server ? { server } : {}) }))); },
                  (itemOf(r)?.quantity ?? 1) > 1 ? "Vale para todas las unidades de este producto que falten." : undefined) : (
                  <span className={actions}>
                    <button type="button" disabled={busy} onClick={async () => { if (await sure(r)) void retryEach([r]); }} className={`${act1} btn-primary`}>Reintentar</button>
                    <button type="button" disabled={busy} onClick={() => openFix(`r${r.id}`, r)} className={`${act1} btn-secondary`}>Corregir {id.the}</button>
                    {manualButton(r)}
                  </span>
                ))}
                {paid && r.status === "cancelled" && !moved(r) && (
                  <span className={actions}>
                    <button type="button" disabled={busy} className={`${act1} btn-primary`}
                      onClick={async () => { if (await buy(`¿Comprar ahora «${nameOf(r)}»?`, `${reopened ? `${CLOSED} ` : ""}${TWICE}`)) void retryEach([r]); }}>Comprar ahora</button>
                    {manualButton(r)}
                  </span>
                )}
                {paid && orphan && isRunning(r) && several && <span className={actions}>{manualButton(r)}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {awaiting && autoValid(mine) > 0 && <p className="font-semibold text-info">{status === "cancelado" ? "Si lo vuelves a poner como pagado" : "Al confirmar el pago"}, {autoReadyText(autoValid(mine), alone)}.</p>}
      {missing && (
        <div className="flex flex-wrap items-center gap-2">
          <span>{reopened ? CLOSED : `Pagado y aún sin comprar: ${autoReadyText(ready, alone).replace("se compra y se entrega", "se puede comprar y entregar")}.`}</span>
          <button type="button" disabled={busy} className={`${act1} btn-primary`}
            onClick={async () => { if (await buy(`¿Comprar ahora ${ready > 1 ? "las recargas" : "la recarga"} de este pedido?`, `${targets.length ? `${autoTargetLines(targets, items)}\n\n` : ""}${reopened ? `${CLOSED} ` : ""}${TWICE}`)) void act(() => limit(retryAuto(order.dbId, { only: "buys" }))); }}>Comprar ahora</button>
        </div>
      )}
      {[...groups].map(([k, list]) => {
        const t = list[0], id = autoIdName(t.game), key = `i${t.item}`;
        return (
          <div key={k}>
            {list.map((x) => { const it = items.find((i) => i.itemId === x.item); return `${it?.name ?? "Recarga"}${(it?.quantity ?? 1) > 1 ? ` ×${it!.quantity}` : ""}`; }).join(", ")}
            {" → "}{id.short} <b className={`inline-block max-w-full break-all ${strong}`}>{t.uid ?? (t.raw || "vacío")}{hasZone(t.game) && t.server ? ` (${t.server})` : ""}</b>
            {t.uid && t.noServer && <span className="block font-semibold text-warn">Falta su {hasZone(t.game) ? "Zone ID (el número entre paréntesis junto al ID)" : "servidor"}: así no se comprará. Pídeselo al cliente y corrígelo.</span>}
            {!t.uid && <span className="block font-semibold text-warn">Ese dato no es válido: así no se comprará. Pídeselo al cliente y corrígelo.</span>}
            {list.some((x) => x.many) && <span className="block font-semibold text-warn">Son más de 5 unidades: por seguridad no se compran solas, van a mano.</span>}
            {fix?.key === key ? fixForm(t.game, "Guardar", (uid, server) => void act(() => limit(correctTarget(order.dbId, t.item, uid, server))), "Solo lo guarda en el pedido: todavía no compra nada.")
              : <span className={actions}><button type="button" disabled={busy} onClick={() => openFix(key, { ...t, uid: t.uid ?? t.raw })} className={`${act1} btn-secondary`}>Corregir {id.the}</button></span>}
          </div>
        );
      })}
      {toAccount && (
        <div className="flex flex-wrap items-center gap-2">
          <span>{reopened ? CLOSED_ROBUX : rows.length ? "¿Roblox no acepta su usuario?" : "Envía los Robux a su usuario. ¿Roblox no lo acepta?"}</span>
          <button type="button" disabled={busy} className={`${act1} btn-secondary`}
            onClick={async () => { if (await buy("¿Pasar los Robux que faltan a «Vía Cuenta»?", `${reopened ? `${CLOSED_ROBUX}\n\n` : ""}Al cliente le llega un aviso con el botón seguro para enviarte su acceso, y tú los cargas entrando a su cuenta, al mismo precio. Pregúntale antes si está de acuerdo.${odd.length ? `\n\nOjo: por cuenta no vendemos ${odd.map((i) => i.name).join(" ni ")} (solo ${VIA_CUENTA.map((p) => robuxNumber(p.robux, false)).join(", ")}). Acuerda con el cliente cuántos recibirá.` : ""}`, "Pasar a Vía Cuenta")) void act(() => limit(moveToAccount(order.dbId))); }}>Pasar a Vía Cuenta</button>
        </div>
      )}
      {paid && stuck.length > 1 && (
        <button type="button" disabled={busy} className={`${act1} btn-primary`}
          onClick={async () => {
            if (await buy(`¿Reintentar estas ${stuck.length} recargas?`, `${stuck.map((r) => `• ${nameOf(r)}${r.uid ? ` · ${autoIdName(r.game).short} ${r.uid}` : ""}`).join("\n")}\n\n${stuck.some(closed) ? "Este pedido ya se había entregado o reembolsado antes. " : ""}Si alguna ya la hiciste a mano, cancela y márcala primero con «Ya la hice a mano»: si no, el cliente la recibiría dos veces.`, "Reintentar todas")) void retryEach(stuck);
          }}>
          Reintentar las {stuck.length}
        </button>
      )}
      {paid && stuck.some(closed) && <p className="font-semibold text-warn">Este pedido ya se había entregado o reembolsado antes: revisa si la recarga ya se hizo a mano.</p>}
      {paid && stuck.length > 0 && !several && <p>También puedes hacerla a mano y marcar el pedido como Entregado.</p>}
      {byHand.length > 0 && <p>No se compra solo, va a mano: <b className={strong}>{byHand.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", ")}</b>.</p>}
      {note && <p role="status" className="font-semibold text-warn">{note}</p>}
      {error && <p role="alert" className="flex items-start gap-1.5 font-semibold text-danger"><TriangleAlert size={15} className="mt-0.5 flex-shrink-0" aria-hidden /> {error}</p>}
    </div>
  );
}
