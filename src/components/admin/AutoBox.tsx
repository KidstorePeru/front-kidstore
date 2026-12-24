"use client";
// Recargas automáticas dentro de un pedido (chat y pestaña Pedidos): cómo va cada una, por qué no salió y qué se puede
// hacer con ella. Cada botón actúa solo sobre SU recarga: las demás pueden haberse hecho ya a mano.
import { VIA_CUENTA, robuxNumber } from "@/data/roblox";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { ChatOrder } from "@/components/admin/AdminChat";
import { AUTO_LABEL, AUTO_SERVERS, AUTO_ZONES, autoIdName, autoReadyText, autoTargetLines, autoValid, correctTarget, isRunning, isStuck, markAutoManual, moveToAccount, retryAuto, type AutoReply, type AutoRow, type AutoTarget } from "@/lib/autoOrders";

const TWICE = "Si ya la hiciste a mano, cancela: el cliente la recibiría dos veces.";
const CLOSED = "Este pedido ya se había entregado o reembolsado antes: cómprala solo si de verdad falta.";
const CLOSED_ROBUX = "Este pedido ya se había entregado o reembolsado antes: revisa primero si los Robux de verdad faltan.";

export default function AutoBox({ order, status, now }: { order: ChatOrder; status: string; now: number }) {
  const rows = order.auto ?? [];
  const ready = order.autoReady ?? 0;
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
  const moved = (r: AutoRow) => order.items.some((i) => i.itemId === r.item && !!i.slug && i.slug !== r.product);
  const cancelled = paid && rows.some((r) => r.status === "cancelled" && !moved(r));
  const orphan = !!order.autoOff && running; // enviada, pero sin la clave nadie pregunta cómo va
  // Pagado y con recargas que se pueden comprar solas, pero no se pidió ninguna (p. ej. el juego se encendió después).
  // Recién confirmado aún no se sabe: la recarga se está pidiendo y llega con la siguiente lectura de los pedidos.
  const missing = paid && order.status === "procesando" && ready > 0 && !rows.length
    && now - Date.parse(order.updatedAt ?? order.createdAt) > 10_000;
  // El resto del pedido, que no se compra solo.
  const byHand = paid && rows.length ? order.items.filter((i) => i.itemId != null && !rows.some((r) => r.item === i.itemId && !moved(r))) : [];
  // Robux con solo el usuario que faltan y no se están comprando: se puede ofrecer cargarlos entrando a su cuenta.
  // (Recién confirmado, sin ninguna pedida todavía, no: la compra está por salir.)
  const movable = paid && order.status === "procesando" && (rows.length > 0 || !ready) ? order.items.filter((i) => {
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
  for (const t of awaiting || missing ? order.autoTargets ?? [] : []) {
    const k = `${t.game}|${t.uid ?? `?${t.raw}`}|${t.server ?? ""}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const badTarget = [...groups.values()].some(([t]) => !t.uid || t.noServer);
  const color = stuck.length || cancelled || missing || orphan || badTarget ? "251,191,36" : running || awaiting ? "96,165,250" : "52,211,153";

  async function act(what: () => Promise<AutoReply>) {
    setBusy(true); setError(null); setNote(null);
    const r = await what();
    setBusy(false);
    if (r.error) setError(r.error); else setFix(null);
    if (r.note) setNote(r.note);
  }
  /** Una por una, justo las de la lista que aceptó: el pedido puede tener otras anuladas o ya hechas a mano. */
  const retryEach = (list: AutoRow[]) => act(async () => {
    let out: AutoReply = {};
    for (const r of list) { const x = await retryAuto(order.dbId, { row: r.id }); if (x.error) out = x; }
    return out;
  });

  /** ¿El pedido se entregó o se reembolsó DESPUÉS de pedir esta recarga (y luego se reabrió)? Pudo hacerse a mano. */
  const closed = (r: AutoRow) => [order.deliveredAt, order.refundedAt].some((t) => !!t && Date.parse(t) > Date.parse(r.since));
  /** Siempre pregunta: una recarga que no salió sola pudo hacerse ya a mano, y el proveedor no lo sabe. */
  const sure = (r: AutoRow) => window.confirm(`¿Comprar ahora «${nameOf(r)}»?\n\n${closed(r) ? `${CLOSED} ` : ""}${TWICE}`);

  const hasZone = (game: string) => AUTO_ZONES.includes(game);
  const openFix = (key: string, r: { game: string; uid: string | null; server: string | null }) => { setError(null); setFix({ key, uid: r.uid ?? "", server: (hasZone(r.game) ? r.server : AUTO_SERVERS[r.game]?.find((s) => s.id === r.server)?.label) ?? "" }); };
  const itemOf = (r: AutoRow) => order.items.find((i) => i.itemId === r.item) ?? order.items.find((i) => i.slug === r.product);
  const nameOf = (r: AutoRow) => {
    const it = itemOf(r), n = it?.quantity ?? 1;
    // Un problema de toda la línea (ID no válido, demasiadas unidades) se ve en una sola fila, que vale por todas.
    const units = n < 2 ? "" : rows.filter((x) => x.item === r.item).length === 1 ? ` (las ${n} unidades)` : ` (${r.unit} de ${n})`;
    return `${it?.name ?? r.product}${units}`;
  };
  const several = rows.length > 1 || order.items.length > 1;
  const input = { background: "#181924", border: "1px solid rgba(255,255,255,0.18)", color: "#fff" };
  const act1 = "inline-flex items-center px-2.5 py-1 rounded-lg font-bold disabled:opacity-50";
  const amber = { background: "rgba(251,191,36,0.16)", border: "1px solid rgba(251,191,36,0.4)", color: "#FDE68A" };
  const soft = { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "rgba(255,255,255,0.85)" };
  const dim = { color: "rgba(255,255,255,0.65)" };

  const manualButton = (r: AutoRow) => several && (
    <button type="button" disabled={busy} className={act1} style={soft}
      onClick={() => { if (window.confirm(`¿Ya le hiciste a mano «${nameOf(r)}» a este cliente?\n\nNo se volverá a comprar sola. Si era lo último que faltaba, el pedido pasa a Entregado y se le avisa.`)) void act(() => markAutoManual(order.dbId, r.id)); }}>Ya la hice a mano</button>
  );
  const actions = "flex items-center gap-1.5 flex-wrap mt-1";

  /** Formulario para corregir el ID (y el servidor, si el juego lo pide). `save` = lo que hace al enviarlo. */
  const fixForm = (game: string, label: string, save: (uid: string, server?: string) => void, hint?: string) => fix && (
    <form className={actions} onSubmit={(e) => { e.preventDefault(); save(fix.uid, fix.server || undefined); }}>
      <input autoFocus inputMode={autoIdName(game).short === "ID" && game !== "stumbleguys" ? "numeric" : "text"} aria-label={`${autoIdName(game).short} correcto`} placeholder={`${autoIdName(game).short} correcto`} value={fix.uid}
        onChange={(e) => setFix({ ...fix, uid: e.target.value })} className="h-8 px-2 rounded-lg w-36 text-base sm:text-[13px]" style={input} />
      {AUTO_SERVERS[game] && (
        <select aria-label="Servidor del jugador" value={fix.server} onChange={(e) => setFix({ ...fix, server: e.target.value })} className="h-8 px-2 rounded-lg text-base sm:text-[13px]" style={input}>
          <option value="">Servidor…</option>
          {AUTO_SERVERS[game].map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
        </select>
      )}
      {hasZone(game) && (
        <input inputMode="numeric" aria-label="Zone ID correcto" placeholder="Zone ID" value={fix.server}
          onChange={(e) => setFix({ ...fix, server: e.target.value })} className="h-8 px-2 rounded-lg w-24 text-base sm:text-[13px]" style={input} />
      )}
      <button type="submit" disabled={busy || !fix.uid.trim() || ((!!AUTO_SERVERS[game] || hasZone(game)) && !fix.server.trim())} className="h-8 px-2.5 rounded-lg font-bold disabled:opacity-50"
        style={{ background: "#FBBF24", color: "#261a04" }}>{label}</button>
      <button type="button" onClick={() => setFix(null)} className="h-8 px-2 font-semibold" style={{ color: "rgba(255,255,255,0.7)" }}>Cancelar</button>
      {hint && <span className="basis-full" style={dim}>{hint}</span>}
    </form>
  );

  return (
    <div className="rounded-xl px-3 py-2 space-y-1.5 text-[12px] leading-snug" style={{ background: `rgba(${color},0.08)`, border: `1px solid rgba(${color},0.28)`, color: "rgba(255,255,255,0.8)" }}>
      <p className="font-bold text-white flex items-center gap-1.5">⚡ Entrega automática
        {rows.some((r) => r.simulated) && <span className="text-[10px] font-bold px-1.5 rounded" style={{ background: "rgba(255,255,255,0.12)" }}>PRUEBA</span>}
        {busy && <Loader2 size={13} className="animate-spin" aria-label="Guardando" />}
      </p>
      {rows.length > 0 && (
        <ul className="space-y-1.5">
          {rows.map((r) => {
            const id = autoIdName(r.game);
            const l = orphan && isRunning(r) ? { text: "Enviada, sin confirmar", color: "#FDE68A" } : AUTO_LABEL[r.status];
            return (
              <li key={r.id}>
                <span className="font-semibold">{nameOf(r)}</span>
                {": "}<span className="font-bold" style={{ color: l.color }}>{l.text}</span>
                {r.uid ? <> · {id.short} <span className="break-all">{r.uid}</span>{hasZone(r.game) && r.server ? ` (${r.server})` : ""}</> : null}
                {r.player && r.player !== r.uid ? <> · jugador <b className="text-white break-all">{r.player}</b></> : null}
                {r.status === "completed" && r.charged != null ? <> · costó ${Number(r.charged).toFixed(2)}</> : null}
                {r.reason ? <span className="block" style={dim}>{r.reason}</span> : null}
                {paid && isStuck(r) && (fix?.key === `r${r.id}` ? fixForm(r.game, "Corregir y comprar",
                  (uid, server) => { if (sure(r)) void act(() => retryAuto(order.dbId, { row: r.id, uid, ...(server ? { server } : {}) })); },
                  (itemOf(r)?.quantity ?? 1) > 1 ? "Vale para todas las unidades de este producto que falten." : undefined) : (
                  <span className={actions}>
                    <button type="button" disabled={busy} onClick={() => { if (sure(r)) void retryEach([r]); }} className={act1} style={amber}>Reintentar</button>
                    <button type="button" disabled={busy} onClick={() => openFix(`r${r.id}`, r)} className={act1} style={soft}>Corregir {id.the}</button>
                    {manualButton(r)}
                  </span>
                ))}
                {paid && r.status === "cancelled" && !moved(r) && (
                  <span className={actions}>
                    <button type="button" disabled={busy} className={act1} style={amber}
                      onClick={() => { if (window.confirm(`¿Comprar ahora «${nameOf(r)}»?\n\n${reopened ? `${CLOSED} ` : ""}${TWICE}`)) void retryEach([r]); }}>Comprar ahora</button>
                    {manualButton(r)}
                  </span>
                )}
                {paid && orphan && isRunning(r) && several && <span className={actions}>{manualButton(r)}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {awaiting && autoValid(order) > 0 && <p className="font-semibold" style={{ color: "#93C5FD" }}>{status === "cancelado" ? "Si lo vuelves a poner como pagado" : "Al confirmar el pago"}, {autoReadyText(autoValid(order), order.items.length)}.</p>}
      {missing && (
        <div className="flex items-center gap-2 flex-wrap">
          <span>{reopened ? CLOSED : `Pagado y aún sin comprar: ${autoReadyText(ready, order.items.length).replace("se compra y se entrega", "se puede comprar y entregar")}.`}</span>
          <button type="button" disabled={busy} className={act1} style={amber}
            onClick={() => { if (window.confirm(`¿Comprar ahora ${ready > 1 ? "las recargas" : "la recarga"} de este pedido?\n\n${order.autoTargets?.length ? `${autoTargetLines(order.autoTargets, order.items)}\n\n` : ""}${reopened ? `${CLOSED} ` : ""}${TWICE}`)) void act(() => retryAuto(order.dbId)); }}>Comprar ahora</button>
        </div>
      )}
      {[...groups].map(([k, list]) => {
        const t = list[0], id = autoIdName(t.game), key = `i${t.item}`;
        return (
          <div key={k}>
            {list.map((x) => { const it = order.items.find((i) => i.itemId === x.item); return `${it?.name ?? "Recarga"}${(it?.quantity ?? 1) > 1 ? ` ×${it!.quantity}` : ""}`; }).join(", ")}
            {" → "}{id.short} <b className="text-white break-all">{t.uid ?? (t.raw || "vacío")}{hasZone(t.game) && t.server ? ` (${t.server})` : ""}</b>
            {t.uid && t.noServer && <span className="block font-semibold" style={{ color: "#FDE68A" }}>Falta su {hasZone(t.game) ? "Zone ID (el número entre paréntesis junto al ID)" : "servidor"}: así no se comprará. Pídeselo al cliente y corrígelo.</span>}
            {!t.uid && <span className="block font-semibold" style={{ color: "#FDE68A" }}>Ese dato no es válido: así no se comprará. Pídeselo al cliente y corrígelo.</span>}
            {list.some((x) => x.many) && <span className="block font-semibold" style={{ color: "#FDE68A" }}>Son más de 5 unidades: por seguridad no se compran solas, van a mano.</span>}
            {fix?.key === key ? fixForm(t.game, "Guardar", (uid, server) => void act(() => correctTarget(order.dbId, t.item, uid, server)), "Solo lo guarda en el pedido: todavía no compra nada.")
              : <span className={actions}><button type="button" disabled={busy} onClick={() => openFix(key, { ...t, uid: t.uid ?? t.raw })} className={act1} style={soft}>Corregir {id.the}</button></span>}
          </div>
        );
      })}
      {toAccount && (
        <div className="flex items-center gap-2 flex-wrap">
          <span style={dim}>{reopened ? CLOSED_ROBUX : rows.length ? "¿Roblox no acepta su usuario?" : "Envía los Robux a su usuario. ¿Roblox no lo acepta?"}</span>
          <button type="button" disabled={busy} className={act1} style={soft}
            onClick={() => { if (window.confirm(`¿Pasar los Robux que faltan de este pedido a «Vía Cuenta»?\n\n${reopened ? `${CLOSED_ROBUX}\n\n` : ""}Al cliente le llega un aviso con el botón seguro para enviarte su acceso, y tú los cargas entrando a su cuenta, al mismo precio. Pregúntale antes si está de acuerdo.${odd.length ? `\n\nOjo: por cuenta no vendemos ${odd.map((i) => i.name).join(" ni ")} (solo ${VIA_CUENTA.map((p) => robuxNumber(p.robux, false)).join(", ")}). Acuerda con el cliente cuántos recibirá.` : ""}`)) void act(() => moveToAccount(order.dbId)); }}>Pasar a Vía Cuenta</button>
        </div>
      )}
      {paid && stuck.length > 1 && (
        <button type="button" disabled={busy} className={act1} style={amber}
          onClick={() => {
            if (window.confirm(`¿Reintentar estas ${stuck.length} recargas?\n\n${stuck.map((r) => `• ${nameOf(r)}${r.uid ? ` · ${autoIdName(r.game).short} ${r.uid}` : ""}`).join("\n")}\n\n${stuck.some(closed) ? "Este pedido ya se había entregado o reembolsado antes. " : ""}Si alguna ya la hiciste a mano, cancela y márcala primero con «Ya la hice a mano»: si no, el cliente la recibiría dos veces.`)) void retryEach(stuck);
          }}>
          Reintentar las {stuck.length}
        </button>
      )}
      {paid && stuck.some(closed) && <p className="font-semibold" style={{ color: "#FDE68A" }}>Este pedido ya se había entregado o reembolsado antes: revisa si la recarga ya se hizo a mano.</p>}
      {paid && stuck.length > 0 && !several && <p style={dim}>También puedes hacerla a mano y marcar el pedido como Entregado.</p>}
      {byHand.length > 0 && <p style={dim}>No se compra solo, va a mano: <b className="text-white">{byHand.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", ")}</b>.</p>}
      {note && <p role="status" className="font-semibold" style={{ color: "#FDE68A" }}>{note}</p>}
      {error && <p role="alert" className="font-semibold" style={{ color: "#FCA5A5" }}>⚠ {error}</p>}
    </div>
  );
}
