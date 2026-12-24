"use client";
// Pedidos por WhatsApp que nunca se pagaron (más de 48 h): se cancelan juntos, viendo antes cuáles son.
import { useState } from "react";
import { CircleCheck, Loader2, TriangleAlert } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { pushStatus } from "./api";
import { itemsText, money1, relativeTime } from "./format";
import type { Order } from "./types";

export default function AbandonedDialog({ orders, now, onClose }: { orders: Order[]; now: number; onClose: () => void }) {
  // La lista se fija al abrir: al cancelarse uno desaparece del panel, pero aquí sigue a la vista con su resultado.
  const [list] = useState(() => [...orders].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)));
  const [off, setOff] = useState<ReadonlySet<string>>(new Set()); // los que se dejan como están
  const [note, setNote] = useState("No recibimos el pago del pedido.");
  const [tell, setTell] = useState(true);
  const [result, setResult] = useState<Record<string, true | string>>({});
  const [running, setRunning] = useState(false);
  const picked = list.filter((o) => !off.has(o.dbId) && result[o.dbId] !== true);
  const done = Object.values(result).filter((r) => r === true).length;
  const failed = Object.values(result).length - done;

  async function run() {
    setRunning(true);
    for (const o of picked) { // de uno en uno: cada cancelación envía su aviso al cliente
      const r = await pushStatus(o.dbId, "cancelado", { note: note.trim() || undefined, from: o.status, quiet: !tell });
      setResult((prev) => ({ ...prev, [o.dbId]: r }));
    }
    setRunning(false);
  }

  return (
    <Dialog open onClose={() => { if (!running) onClose(); }} variant="sheet" width={620} title={`Pedidos sin pagar de más de 48 h (${list.length})`} keepOnOutside
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <p aria-live="polite" className="text-[13px] text-muted sm:mr-auto">{running ? `Cancelando ${Object.keys(result).length + 1}…` : done ? `${done} ${done === 1 ? "cancelado" : "cancelados"}${failed ? ` · ${failed} no se pudo` : ""}` : `${picked.length} de ${list.length} elegidos`}</p>
          <button type="button" disabled={running} onClick={onClose} className="btn btn-secondary">{done ? "Listo" : "No, volver"}</button>
          {picked.length > 0 && (
            <button type="button" disabled={running} onClick={() => void run()} className="btn btn-danger">
              {running && <Loader2 size={16} aria-hidden className="animate-spin" />} Cancelar {picked.length === 1 ? "1 pedido" : `${picked.length} pedidos`}
            </button>
          )}
        </div>
      )}>
      <div className="space-y-4">
        <p className="text-sm text-muted">Son pedidos por WhatsApp que siguen esperando el pago. Desmarca los que todavía estés conversando.</p>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-sunken px-3.5 py-2.5 text-[13px]">
          <input type="checkbox" checked={tell} disabled={running} onChange={(e) => setTell(e.target.checked)} className="h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
          <span><b className="block text-sm text-ink">Avisar al cliente</b><span className="text-muted">{tell ? "A cada uno le llega un correo que dice que su pedido se canceló." : "No les llega nada; solo lo ven si abren la página de su pedido. Útil para pedidos de prueba, repetidos o muy viejos."}</span></span>
        </label>
        <div>
          <label htmlFor="ab-note" className="field-label">{tell ? "Motivo que verá el cliente (opcional)" : "Motivo (opcional, sale en la página del pedido)"}</label>
          <input id="ab-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} disabled={running} className="field" />
        </div>
        {list.length > 1 && !running && !done && (
          <button type="button" onClick={() => setOff(off.size ? new Set() : new Set(list.map((o) => o.dbId)))} className="btn btn-ghost btn-sm -ml-3">{off.size ? "Marcar todos" : "Desmarcar todos"}</button>
        )}
        <ul className="divide-y divide-line-soft rounded-xl border border-line">
          {list.map((o) => {
            const r = result[o.dbId], on = !off.has(o.dbId);
            return (
              <li key={o.dbId}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 px-3.5 py-2.5">
                  {r === true ? <CircleCheck size={20} aria-label="Cancelado" className="flex-shrink-0 text-ok" />
                    : <input type="checkbox" checked={on} disabled={running} className="h-5 w-5 flex-shrink-0 accent-[var(--primary)]"
                        onChange={() => setOff((s) => { const n = new Set(s); if (on) n.add(o.dbId); else n.delete(o.dbId); return n; })} />}
                  <span className="min-w-0 flex-1 text-[13px]">
                    <span className="block truncate font-bold text-ink">#{o.id} · {o.customerName}</span>
                    <span className="block truncate text-muted">{itemsText(o)}</span>
                    {typeof r === "string" && <span role="alert" className="mt-0.5 flex items-start gap-1.5 font-semibold text-danger"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-shrink-0" /> {r}</span>}
                  </span>
                  <span className="flex-shrink-0 text-right text-[13px]"><b className="block text-ink">{money1(o.total, o.currency)}</b><span className="text-xs text-subtle">{relativeTime(o.createdAt, now)}</span></span>
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}
