"use client";
// Comprobante de pago: ver la captura al lado de lo que debe decir, y confirmar o rechazar (con el motivo que verá el cliente).
import { useState } from "react";
import { ExternalLink, ImageOff, Maximize2, MessageCircle, RefreshCw, ShieldCheck, TriangleAlert, XCircle } from "lucide-react";
import { tone } from "@/lib/tones";
import Dialog from "@/components/ui/Dialog";
import { REJECT_REASONS } from "../AdminChat";
import { useCloseTiktok } from "../chat/Sheets";
import { insideTiktok } from "../chat/tiktok";
import { inDoubt, pushStatus } from "./api";
import { snack } from "./ask";
import { askPayment } from "./askStatus";
import { formatDate, money1, relativeTime } from "./format";
import { paymentName } from "./status";
import { SectionTitle } from "./ui";
import type { WarnContext } from "../priceCheck";
import type { Order } from "./types";

export default function ProofPanel({ order, now, ctx, onOpenChat }: { order: Order; now: number; ctx: WarnContext; onOpenChat: (dbId: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [error, setError] = useState("");
  const [doubt, setDoubt] = useState<string | null>(null); // lo que se pidió, si no se sabe si se guardó
  if (doubt && doubt === order.status) { setDoubt(null); setError(""); setRejecting(false); setReason(""); }
  const src = `/api/admin-orders/${order.dbId}/proof${tries ? `?r=${tries}` : ""}`;
  const money = money1(order.total, order.currency);
  const canConfirm = order.status === "verificar" || order.status === "rechazado";
  const tiktok = useCloseTiktok(order, insideTiktok(order));
  // Rechazar es para un pago que no llegó: con el pedido entregado, cancelado o ya reembolsado no tiene sentido.
  const canReject = order.status === "verificar" || order.status === "procesando" || order.newProof;

  async function set(ui: string, note?: string) {
    if (ui === "procesando" && !(await askPayment(order, ctx))) return; // pregunta solo si algo no cuadra, si va a comprar una recarga o si es de TikTok
    setBusy(true); setError(""); setDoubt(null);
    const r = await pushStatus(order.dbId, ui, { note, from: order.status, ...(ui === "rechazado" ? tiktok.sent : {}) });
    setBusy(false);
    if (r !== true) { setDoubt(inDoubt(r) && ui !== order.status ? ui : null); return setError(r); }
    setRejecting(false); setReason("");
    snack({ text: ui === "procesando" ? `Pago del pedido #${order.id} confirmado` : `Pago del pedido #${order.id} rechazado: el cliente ya ve el motivo`, ok: true });
  }

  return (
    <section>
      <SectionTitle>Comprobante de pago</SectionTitle>
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="relative h-72 w-full flex-shrink-0 overflow-hidden rounded-xl border border-line bg-sunken sm:w-56">
          {failed ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center text-[13px] text-muted">
              <ImageOff size={24} aria-hidden /> No se pudo cargar la captura
              <button type="button" onClick={() => { setFailed(false); setTries((n) => n + 1); }} className="btn btn-secondary btn-sm"><RefreshCw size={14} aria-hidden /> Reintentar</button>
            </div>
          ) : (
            <button type="button" onClick={() => setZoom(true)} aria-label={`Ver en grande la captura del pedido #${order.id}`} className="block h-full w-full cursor-zoom-in">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por el proxy del panel */}
              <img src={src} alt="" className="h-full w-full object-contain" onError={() => setFailed(true)} />
              <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-lg border border-line bg-card px-2 py-1 text-xs font-bold text-ink"><Maximize2 size={13} aria-hidden /> Ampliar</span>
            </button>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-muted">{canConfirm ? "Debe haberte llegado" : "Monto del pedido"}</p>
          <p className="text-[28px] font-bold leading-tight tracking-tight text-ink">{money}</p>
          <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
            <dt className="text-subtle">Por</dt><dd className="font-semibold text-ink">{paymentName(order.paymentMethod)}</dd>
            <dt className="text-subtle">Pedido hecho</dt><dd className="font-semibold text-ink">{formatDate(order.createdAt)} <span className="font-normal text-muted">({relativeTime(order.createdAt, now)})</span></dd>
          </dl>
          {canConfirm && (
            <p className="mt-3 text-[13px] leading-relaxed text-muted">Compara el <b className="text-ink">monto</b>, la <b className="text-ink">fecha</b> y el <b className="text-ink">número de operación</b> con el movimiento de tu cuenta. La captura sola no prueba que el dinero llegó.</p>
          )}
          {order.status === "rechazado" && order.statusNote && (
            <p className="mt-3 rounded-xl bg-danger-soft px-3 py-2.5 text-[13px] text-danger"><b>Rechazado:</b> {order.statusNote}</p>
          )}

          {order.newProof && !rejecting && (
            <div className="mt-3 rounded-xl px-3 py-2.5 text-[13px]" style={tone("violet")}>
              <p><b>Después del rechazo mandó otra captura</b> por el chat. Esta es la primera: mira la nueva antes de decidir.</p>
              <button type="button" onClick={() => onOpenChat(order.dbId)} className="btn btn-secondary btn-sm mt-2 max-sm:min-h-11"><MessageCircle size={15} aria-hidden /> Ver la captura nueva</button>
            </div>
          )}

          {rejecting ? (
            <fieldset className="mt-4 space-y-3" disabled={busy}>
              <legend className="text-sm font-bold text-ink">¿Por qué lo rechazas? El cliente lo verá</legend>
              {tiktok.node}
              <div className="flex flex-wrap gap-2">
                {REJECT_REASONS.map((r) => (
                  <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)}
                    className={`min-h-10 rounded-full border px-3.5 py-1.5 text-left text-[13px] font-semibold transition-colors ${reason === r ? "border-danger bg-danger-soft text-danger" : "border-line text-muted hover:border-line-strong hover:text-ink"}`}>{r}</button>
                ))}
              </div>
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} aria-label="Motivo del rechazo" placeholder="O escribe el motivo…" className="field" />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void set("rechazado", reason.trim())} disabled={busy || !reason.trim() || tiktok.hold} className="btn btn-danger">{busy ? "Rechazando…" : "Rechazar y avisar al cliente"}</button>
                <button type="button" onClick={() => { setRejecting(false); setReason(""); }} className="btn btn-ghost">No, volver</button>
              </div>
            </fieldset>
          ) : (canConfirm || canReject) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {canConfirm && <button type="button" onClick={() => void set("procesando")} disabled={busy} className="btn btn-success max-sm:flex-1 max-sm:px-2 max-sm:text-sm"><ShieldCheck size={17} aria-hidden /> {busy ? "Confirmando…" : "Confirmar pago"}</button>}
              {canReject && <button type="button" onClick={() => setRejecting(true)} disabled={busy} className="btn btn-danger-soft max-sm:flex-1 max-sm:px-2 max-sm:text-sm"><XCircle size={17} aria-hidden /> {order.newProof ? "Rechazar también la nueva" : "Rechazar pago"}</button>}
            </div>
          )}
          {error && <p role="alert" className="mt-3 flex gap-2 text-[13px] font-semibold text-danger"><TriangleAlert size={16} aria-hidden className="mt-0.5 flex-shrink-0" /> {error}</p>}
        </div>
      </div>

      <Dialog open={zoom} onClose={() => setZoom(false)} width={720} title={`Captura del pedido #${order.id} · ${money}`} bodyClassName="p-3"
        footer={<a href={src} target="_blank" rel="noopener noreferrer" className="btn btn-secondary"><ExternalLink size={16} aria-hidden /> Abrir en otra pestaña</a>}>
        {/* eslint-disable-next-line @next/next/no-img-element -- la misma captura, en grande */}
        {zoom && <img src={src} alt={`Captura del pago del pedido #${order.id}`} className="mx-auto max-h-[70dvh] rounded-lg object-contain" />}
      </Dialog>
    </section>
  );
}
