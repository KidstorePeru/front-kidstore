"use client";
// Recargas automáticas dentro del chat de un pedido: cómo va cada una, por qué no salió y el botón para reintentar.
import { useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import type { ChatOrder } from "@/components/admin/AdminChat";
import { AUTO_LABEL, AUTO_SERVERS, autoRunning, autoStuck, retryAuto, type AutoRow } from "@/lib/autoOrders";

export default function AutoBox({ order, status }: { order: ChatOrder; status: string }) {
  const rows = order.auto ?? [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fix, setFix] = useState<{ row: number; uid: string; server: string } | null>(null); // corrigiendo el ID de una recarga

  if (!rows.length) {
    return order.autoReady && (status === "verificar" || status === "pendiente" || status === "rechazado")
      ? <p className="text-[11px] sm:text-[12px] font-bold leading-snug" style={{ color: "#93C5FD" }}>
          ⚡ Al confirmar el pago, {order.autoReady < order.items.length ? "una parte de este pedido se compra y se entrega sola" : "la recarga se compra y se entrega sola"}.
        </p>
      : null;
  }
  const running = autoRunning(rows), stuck = autoStuck(rows);
  const color = stuck ? "251,191,36" : running ? "96,165,250" : "52,211,153";

  async function retry(correction?: { row: number; uid: string; server?: string }) {
    setBusy(true); setError(null);
    const r = await retryAuto(order.dbId, correction);
    setBusy(false);
    if (r === true) setFix(null);
    if (r !== true) setError(r);
  }

  const openFix = (r: AutoRow) => setFix({ row: r.id, uid: r.uid ?? "", server: AUTO_SERVERS[r.game]?.find((s) => s.id === r.server)?.label ?? "" });
  const input = { background: "#181924", border: "1px solid rgba(255,255,255,0.18)", color: "#fff" };

  return (
    <div className="rounded-xl px-3 py-2 space-y-1 text-[12px] leading-snug" style={{ background: `rgba(${color},0.08)`, border: `1px solid rgba(${color},0.28)`, color: "rgba(255,255,255,0.8)" }}>
      <p className="font-bold text-white flex items-center gap-1.5">⚡ Entrega automática{rows.some((r) => r.simulated) && <span className="text-[10px] font-bold px-1.5 rounded" style={{ background: "rgba(255,255,255,0.12)" }}>PRUEBA</span>}</p>
      <ul className="space-y-1">
        {rows.map((r) => {
          const item = order.items.find((i) => i.slug === r.product);
          const l = AUTO_LABEL[r.status];
          return (
            <li key={r.id}>
              <span className="font-semibold">{item?.name ?? r.product}{(item?.quantity ?? 1) > 1 ? ` (${r.unit} de ${item?.quantity})` : ""}</span>
              {": "}<span className="font-bold" style={{ color: l.color }}>{l.text}</span>
              {r.player ? <> · jugador <b className="text-white">{r.player}</b></> : null}
              {r.status === "completed" && r.charged != null ? <> · costó ${Number(r.charged).toFixed(2)}</> : null}
              {r.reason ? <span className="block" style={{ color: "rgba(255,255,255,0.65)" }}>{r.reason}</span> : null}
              {(r.status === "held" || r.status === "failed") && status === "procesando" && (fix?.row === r.id ? (
                <form className="flex items-center gap-1.5 flex-wrap mt-1" onSubmit={(e) => { e.preventDefault(); void retry({ row: r.id, uid: fix.uid, ...(fix.server ? { server: fix.server } : {}) }); }}>
                  <input autoFocus inputMode="numeric" aria-label="ID correcto del jugador" placeholder="ID correcto" value={fix.uid}
                    onChange={(e) => setFix({ ...fix, uid: e.target.value })} className="h-8 px-2 rounded-lg w-36 text-[13px]" style={input} />
                  {AUTO_SERVERS[r.game] && (
                    <select aria-label="Servidor del jugador" value={fix.server} onChange={(e) => setFix({ ...fix, server: e.target.value })} className="h-8 px-2 rounded-lg text-[13px]" style={input}>
                      <option value="">Servidor…</option>
                      {AUTO_SERVERS[r.game].map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
                    </select>
                  )}
                  <button type="submit" disabled={busy || !fix.uid.trim() || (!!AUTO_SERVERS[r.game] && !fix.server)} className="h-8 px-2.5 rounded-lg font-bold disabled:opacity-50"
                    style={{ background: "#FBBF24", color: "#261a04" }}>Corregir y comprar</button>
                  <button type="button" onClick={() => setFix(null)} className="h-8 px-2 font-semibold" style={{ color: "rgba(255,255,255,0.7)" }}>Cancelar</button>
                </form>
              ) : (
                <button type="button" onClick={() => openFix(r)} className="underline font-semibold" style={{ color: "#FDE68A" }}>El cliente se equivocó de ID: corregirlo</button>
              ))}
            </li>
          );
        })}
      </ul>
      {stuck && status === "procesando" && (
        <div className="flex items-center gap-2 flex-wrap pt-0.5">
          <button type="button" onClick={() => void retry()} disabled={busy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold disabled:opacity-50"
            style={{ background: "rgba(251,191,36,0.16)", border: "1px solid rgba(251,191,36,0.4)", color: "#FDE68A" }}>
            {busy ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />} Reintentar la compra
          </button>
          <span style={{ color: "rgba(255,255,255,0.65)" }}>o hazla a mano y pulsa «Marcar entregado».</span>
        </div>
      )}
      {error && stuck && <p role="alert" className="font-semibold" style={{ color: "#FCA5A5" }}>⚠ {error}</p>}
    </div>
  );
}
