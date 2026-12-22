"use client";
// Recargas automáticas dentro de un pedido (chat y pestaña Pedidos): cómo va cada una, por qué no salió y qué se puede
// hacer con ella. Cada botón actúa solo sobre SU recarga: las demás pueden haberse hecho ya a mano.
import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { ChatOrder } from "@/components/admin/AdminChat";
import { AUTO_LABEL, AUTO_SERVERS, autoReadyText, isRunning, isStuck, markAutoManual, retryAuto, type AutoRow } from "@/lib/autoOrders";

const TWICE = "Si ya la hiciste a mano, cancela: el cliente la recibiría dos veces.";

export default function AutoBox({ order, status }: { order: ChatOrder; status: string }) {
  const rows = order.auto ?? [];
  const ready = order.autoReady ?? 0;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fix, setFix] = useState<{ row: number; uid: string; server: string } | null>(null); // corrigiendo el ID de una recarga

  const paid = status === "procesando";
  const stuck = rows.filter(isStuck), running = rows.some(isRunning);
  // Pagado y con recargas que se pueden comprar solas, pero no hay ninguna pedida (p. ej. el juego se encendió después).
  const missing = paid && ready > 0 && rows.every((r) => r.status === "cancelled");

  if (!rows.length && !missing) {
    return ready > 0 && (status === "verificar" || status === "pendiente" || status === "rechazado")
      ? <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: "#93C5FD" }}>
          ⚡ Al confirmar el pago, {autoReadyText(ready, order.items.length)}.
        </p>
      : null;
  }
  const color = stuck.length ? "251,191,36" : running ? "96,165,250" : "52,211,153";

  async function act(what: () => Promise<true | string>) {
    setBusy(true); setError(null);
    const r = await what();
    setBusy(false);
    if (r === true) setFix(null); else setError(r);
  }
  const buyAll = (question: string) => { if (window.confirm(question)) void act(() => retryAuto(order.dbId)); };

  const openFix = (r: AutoRow) => { setError(null); setFix({ row: r.id, uid: r.uid ?? "", server: AUTO_SERVERS[r.game]?.find((s) => s.id === r.server)?.label ?? "" }); };
  const itemOf = (r: AutoRow) => order.items.find((i) => i.itemId === r.item) ?? order.items.find((i) => i.slug === r.product);
  const nameOf = (r: AutoRow) => { const it = itemOf(r); return `${it?.name ?? r.product}${(it?.quantity ?? 1) > 1 ? ` (${r.unit} de ${it?.quantity})` : ""}`; };
  const several = rows.length > 1 || order.items.length > 1;
  const input = { background: "#181924", border: "1px solid rgba(255,255,255,0.18)", color: "#fff" };
  const act1 = "inline-flex items-center px-2.5 py-1 rounded-lg font-bold disabled:opacity-50";
  const amber = { background: "rgba(251,191,36,0.16)", border: "1px solid rgba(251,191,36,0.4)", color: "#FDE68A" };
  const soft = { background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.14)", color: "rgba(255,255,255,0.85)" };

  return (
    <div className="rounded-xl px-3 py-2 space-y-1.5 text-[12px] leading-snug" style={{ background: `rgba(${color},0.08)`, border: `1px solid rgba(${color},0.28)`, color: "rgba(255,255,255,0.8)" }}>
      <p className="font-bold text-white flex items-center gap-1.5">⚡ Entrega automática
        {rows.some((r) => r.simulated) && <span className="text-[10px] font-bold px-1.5 rounded" style={{ background: "rgba(255,255,255,0.12)" }}>PRUEBA</span>}
        {busy && <Loader2 size={13} className="animate-spin" aria-label="Guardando" />}
      </p>
      {rows.length > 0 && (
        <ul className="space-y-1.5">
          {rows.map((r) => {
            const l = AUTO_LABEL[r.status];
            return (
              <li key={r.id}>
                <span className="font-semibold">{nameOf(r)}</span>
                {": "}<span className="font-bold" style={{ color: l.color }}>{l.text}</span>
                {r.uid ? <> · ID <span className="break-all">{r.uid}</span></> : null}
                {r.player ? <> · jugador <b className="text-white break-all">{r.player}</b></> : null}
                {r.status === "completed" && r.charged != null ? <> · costó ${Number(r.charged).toFixed(2)}</> : null}
                {r.reason ? <span className="block" style={{ color: "rgba(255,255,255,0.65)" }}>{r.reason}</span> : null}
                {paid && isStuck(r) && (fix?.row === r.id ? (
                  <form className="flex items-center gap-1.5 flex-wrap mt-1" onSubmit={(e) => { e.preventDefault(); void act(() => retryAuto(order.dbId, { row: r.id, uid: fix.uid, ...(fix.server ? { server: fix.server } : {}) })); }}>
                    <input autoFocus inputMode="numeric" aria-label="ID correcto del jugador" placeholder="ID correcto" value={fix.uid}
                      onChange={(e) => setFix({ ...fix, uid: e.target.value })} className="h-8 px-2 rounded-lg w-36 text-base sm:text-[13px]" style={input} />
                    {AUTO_SERVERS[r.game] && (
                      <select aria-label="Servidor del jugador" value={fix.server} onChange={(e) => setFix({ ...fix, server: e.target.value })} className="h-8 px-2 rounded-lg text-base sm:text-[13px]" style={input}>
                        <option value="">Servidor…</option>
                        {AUTO_SERVERS[r.game].map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
                      </select>
                    )}
                    <button type="submit" disabled={busy || !fix.uid.trim() || (!!AUTO_SERVERS[r.game] && !fix.server)} className="h-8 px-2.5 rounded-lg font-bold disabled:opacity-50"
                      style={{ background: "#FBBF24", color: "#261a04" }}>Corregir y comprar</button>
                    <button type="button" onClick={() => setFix(null)} className="h-8 px-2 font-semibold" style={{ color: "rgba(255,255,255,0.7)" }}>Cancelar</button>
                  </form>
                ) : (
                  <span className="flex items-center gap-1.5 flex-wrap mt-1">
                    <button type="button" disabled={busy} onClick={() => void act(() => retryAuto(order.dbId, { row: r.id }))} className={act1} style={amber}>Reintentar</button>
                    <button type="button" disabled={busy} onClick={() => openFix(r)} className={act1} style={soft}>Corregir el ID</button>
                    {several && (
                      <button type="button" disabled={busy} className={act1} style={soft}
                        onClick={() => { if (window.confirm(`¿Ya le hiciste a mano «${nameOf(r)}» a este cliente?\n\nNo se volverá a comprar sola.`)) void act(() => markAutoManual(order.dbId, r.id)); }}>Ya la hice a mano</button>
                    )}
                  </span>
                ))}
              </li>
            );
          })}
        </ul>
      )}
      {missing && (
        <div className="flex items-center gap-2 flex-wrap">
          <span>{rows.length ? "Se anuló, pero el pedido sigue pagado y por entregar." : `Pagado y aún sin comprar: ${autoReadyText(ready, order.items.length).replace("se compra y se entrega", "se puede comprar y entregar")}.`}</span>
          <button type="button" disabled={busy} className={act1} style={amber}
            onClick={() => buyAll(`¿Comprar ahora ${ready > 1 ? "las recargas" : "la recarga"} de este pedido?\n\n${TWICE}`)}>Comprar ahora</button>
        </div>
      )}
      {paid && stuck.length > 1 && (
        <button type="button" disabled={busy} className={act1} style={amber}
          onClick={() => buyAll(`¿Reintentar estas ${stuck.length} recargas?\n\n${stuck.map((r) => `• ${nameOf(r)}${r.uid ? ` · ID ${r.uid}` : ""}`).join("\n")}\n\nSi alguna ya la hiciste a mano, cancela y márcala primero con «Ya la hice a mano»: si no, el cliente la recibiría dos veces.`)}>
          Reintentar las {stuck.length}
        </button>
      )}
      {paid && stuck.length > 0 && !several && <p style={{ color: "rgba(255,255,255,0.65)" }}>También puedes hacerla a mano y marcar el pedido como Entregado.</p>}
      {error && (stuck.length > 0 || missing) && <p role="alert" className="font-semibold" style={{ color: "#FCA5A5" }}>⚠ {error}</p>}
    </div>
  );
}
