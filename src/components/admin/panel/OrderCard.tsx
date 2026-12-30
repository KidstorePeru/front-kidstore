"use client";
// Un pedido en la lista: lo justo para reconocerlo y, al abrirlo, todo para revisarlo y moverlo de estado.
import { memo, useMemo, useState } from "react";
import { Ban, CheckCheck, ChevronDown, ExternalLink, Info, MessageCircle, MessageCircleWarning, QrCode, Receipt, TriangleAlert, Undo2, Zap } from "lucide-react";
import { autoTag, isMixed, partsOf } from "@/lib/autoOrders";
import { tone, toneBox } from "@/lib/tones";
import AutoBox from "../AutoBox";
import { useShopIndex, useUsdRate } from "../chat/shop";
import { TIKTOK_TAG } from "../chat/tiktok";
import { refunded } from "../chat/types";
import { handOver, wantHandOver } from "../handOver";
import { deliveryFields, differentAccounts, itemDetailsLine, productKind } from "../orderFields";
import { orderWarnings, realItems } from "../priceCheck";
import { ProductThumb } from "../ProductThumb";
import { RegionTags } from "../RegionTag";
import ProofPanel from "./ProofPanel";
import { inDoubt, pushStatus } from "./api";
import { ask, snack } from "./ask";
import { askStatusChange } from "./askStatus";
import { formatDate, itemsText, money1, relativeTime } from "./format";
import { NEXT_STATUS, nextLabel, PayTag, paymentName, STATUS_ORDER, StatusPill, statusOf, STEP, Tag } from "./status";
import { customerSignals, warningTags, type Known } from "./trust";
import { isStalePending } from "./waiting";
import { CopyBtn, orderSummaryText, SectionTitle, WhatsAppButton } from "./ui";
import type { Order } from "./types";

/** A qué estados se puede pasar desde aquí. Verificar, rechazar y reembolsar tienen su propio sitio (con la captura o en el
 *  chat); un pedido con captura no vuelve a «Esperando pago» ni se marca Entregado aquí: eso lleva su mensaje y sus capturas. */
function otherStatuses(o: Order): string[] {
  if (o.status === "reembolsado") return ["procesando"]; // con el dinero devuelto no hay nada que cancelar
  return STATUS_ORDER.filter((k) => k !== o.status && !["verificar", "rechazado", "reembolsado"].includes(k)
    && !(o.hasProof && (["pendiente", "entregado"].includes(k) || (k === "procesando" && ["verificar", "rechazado"].includes(o.status)))));
}
const actionLabel = (o: Order, to: string) => (to === "cancelado" ? "Cancelar el pedido" : (STEP[to] ?? 0) < (STEP[o.status] ?? 0) ? `Regresar a «${statusOf(to).label}»` : nextLabel(to));

function Field({ label, value, children, copy }: { label: string; value: string; children?: React.ReactNode; copy?: boolean }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 border-b border-line-soft py-2 last:border-0">
      <div className="min-w-0"><dt className="text-xs text-subtle">{label}</dt><dd className="break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">{value}</dd></div>
      <div className="flex flex-shrink-0 items-center gap-1.5">{copy && <CopyBtn text={value} what={label.toLowerCase()} />}{children}</div>
    </div>
  );
}

interface CardProps { order: Order; open: boolean; now: number; known?: Known; onToggle: (dbId: string) => void; onOpenChat: (dbId: string) => void; onFind: (dbId: string) => void; onSearch: (text: string) => void }

function Detail({ order: o, now, known, onOpenChat, onFind, onSearch }: Omit<CardProps, "open" | "onToggle">) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [doubt, setDoubt] = useState<string | null>(null); // lo que se pidió, si no se sabe si se guardó
  if (doubt && doubt === o.status) { setDoubt(null); setError(""); }
  const [more, setMore] = useState(false);
  // Como en el chat: con la tienda de Fortnite y el tipo de cambio de hoy se ve si un regalo o un total en dólares no cuadran.
  const shop = useShopIndex(o.items, now), usdRate = useUsdRate(o.currency === "USD");
  const ctx = useMemo(() => ({ shop, usdRate }), [shop, usdRate]);
  const warnings = useMemo(() => orderWarnings(o, ctx), [o, ctx]), real = useMemo(() => realItems(o, shop), [o, shop]);
  const data = useMemo(() => deliveryFields(o), [o]);
  const perItem = differentAccounts(o.items);
  const sum = o.items.reduce((a, i) => a + i.price * i.quantity, 0);
  const signals = customerSignals(o, known);
  const next = NEXT_STATUS[o.status], options = otherStatuses(o);
  const primary = !o.hasProof && next && options.includes(next) ? next : null;
  const others = options.filter((k) => k !== primary);
  const given = refunded(o);
  const notes = typeof o.formData.notes === "string" ? o.formData.notes.trim() : "";

  async function change(to: string) {
    const ok = await askStatusChange(o, to, ctx);
    if (!ok) return;
    setBusy(true); setError(""); setDoubt(null);
    const r = await pushStatus(o.dbId, to, { ...ok, from: o.status });
    setBusy(false); setMore(false);
    if (r === true) snack({ text: `Pedido #${o.id}: ahora está en «${statusOf(to).label}»`, ok: true });
    else { setError(r); setDoubt(inDoubt(r) && to !== o.status ? to : null); }
  }

  // «Ya lo entregué»: con chat, allí mismo se añaden las capturas; un pedido de WhatsApp no tiene dónde ponerlas.
  async function hand() {
    if (o.hasProof) { wantHandOver(o.dbId); onOpenChat(o.dbId); return; }
    const list = partsOf({ auto: o.auto, items: o.items.map((i, n) => ({ ...i, name: real[n]?.name ?? i.name })) }).flatMap((p) => (p.state === "hand" && p.item.itemId != null ? [p.item] : []));
    if (!(await ask({ title: `¿Ya entregaste ${list.map((i) => i.name).join(", ")}?`, confirm: "Sí, ya lo entregué", tone: "success", body: "El resto del pedido sale solo: cuando salga, pasa a Entregado." }))) return;
    setBusy(true); setError("");
    const r = await handOver(o.dbId, list.map((i) => i.itemId!));
    setBusy(false);
    if (r.error) setError(r.error); else snack({ text: `Pedido #${o.id}: anotado como entregado`, ok: true });
  }

  return (
    <div className="border-t border-line-soft px-4 py-5 lg:px-5">
      {(warnings.length > 0 || signals.length > 0) && (
        <div className="mb-5 space-y-2">
          {warnings.map((w) => (
            <p key={w.id} className="flex gap-2.5 rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed" style={toneBox(w.tone === "danger" ? "danger" : w.tone === "warn" ? "warn" : "info")}>
              {w.tone === "info" ? <Info size={17} aria-hidden className="mt-0.5 flex-shrink-0" /> : <TriangleAlert size={17} aria-hidden className="mt-0.5 flex-shrink-0" />}
              <span className="min-w-0 break-words text-ink">{w.text}
                {w.orders?.map((x) => <button key={x.id} type="button" onClick={() => onFind(x.id)} className="ml-2 min-h-8 font-bold text-primary underline underline-offset-2">Ver el #{x.orderId}</button>)}
                {w.id === "number" && <button type="button" onClick={() => onSearch(`#${o.id}`)} className="ml-2 min-h-8 font-bold text-primary underline underline-offset-2">Ver los dos</button>}
              </span>
            </p>
          ))}
          {signals.length > 0 && <div className="flex flex-wrap gap-1.5">{signals.map((s) => <Tag key={s.key} t={s.tone} title={s.tip}>{s.text}</Tag>)}</div>}
        </div>
      )}

      {/* En una sola columna (hasta 1280 px), «Qué hacer» va primero: el chat queda a la vista al abrir el pedido. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-7 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 max-xl:contents xl:space-y-7">
          {o.hasProof && <ProofPanel order={o} now={now} ctx={ctx} onOpenChat={onOpenChat} />}
          <AutoBox order={o} status={o.status} now={now} onHand={() => void hand()} />
          <section>
            <SectionTitle>{o.items.length === 1 ? "Producto" : `${o.items.length} productos`}</SectionTitle>
            <ul className="divide-y divide-line-soft">
              {o.items.map((item, i) => {
                const r = real[i], kind = productKind(item.slug);
                return (
                  <li key={item.itemId ?? i} className="flex items-center gap-3.5 py-3 first:pt-0">
                    <ProductThumb src={r?.img ?? item.img} name={r?.name ?? item.name} size={56} detail={[kind, `×${item.quantity}`].filter(Boolean).join(" · ")} />
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-bold leading-snug text-ink">{r?.name ?? item.name}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                        {kind && <span>{productKind(item.slug, { region: false })}</span>}<RegionTags items={[item]} long />
                        {/* Los precios de los productos siempre se guardan en soles (también en pedidos en dólares). */}
                        <span className="tabular-nums">{item.quantity} × {money1(item.price, "PEN")}</span>
                      </p>
                      {item.done && <p className="mt-0.5 flex items-center gap-1 text-[13px] font-bold text-ok"><CheckCheck size={15} aria-hidden className="flex-shrink-0" /> Ya lo entregaste</p>}
                      {perItem && itemDetailsLine(item) && <p className="mt-1 break-words text-[13px] font-semibold text-ink [overflow-wrap:anywhere]">{itemDetailsLine(item)}</p>}
                    </div>
                    <p className="flex-shrink-0 text-sm font-bold tabular-nums text-ink">{money1(item.price * item.quantity, "PEN")}</p>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-end justify-between gap-4 border-t border-line pt-3">
              <div className="space-y-1.5"><PayTag method={o.paymentMethod} />
                {o.currency !== "PEN" && <p className="text-xs text-subtle">Los productos suman {money1(sum, "PEN")}; incluye la conversión y la comisión de {paymentName(o.paymentMethod)}.</p>}
              </div>
              <p className="flex-shrink-0 text-right"><span className="block text-xs text-subtle">Total</span><b className="text-xl tabular-nums text-ink">{money1(o.total, o.currency)}</b></p>
            </div>
          </section>
        </div>

        <div className="min-w-0 max-xl:contents xl:space-y-7">
          <section className="max-xl:order-first">
            <SectionTitle right={<CopyBtn text={orderSummaryText(o)} label="Copiar resumen" />}>Qué hacer</SectionTitle>
            <div className="space-y-2.5">
              {o.hasProof && (
                <button type="button" onClick={() => onOpenChat(o.dbId)} className={`btn w-full ${o.status === "procesando" ? "btn-primary" : "btn-secondary"}`}>
                  <MessageCircle size={17} aria-hidden /> {o.status === "procesando" ? "Abrir el chat y entregar" : "Abrir el chat"}{o.chatUnread > 0 ? ` (${o.chatUnread} sin leer)` : ""}
                </button>
              )}
              {primary && <button type="button" disabled={busy} onClick={() => void change(primary)} className="btn btn-success w-full">{busy ? "Guardando…" : nextLabel(primary)}</button>}
              <WhatsAppButton order={o} className="btn btn-secondary w-full" />
              {others.length > 0 && (more ? (
                <div className="flex flex-col gap-2 rounded-xl bg-sunken p-2.5">
                  {others.map((k) => (
                    <button key={k} type="button" disabled={busy} onClick={() => void change(k)} className={`btn btn-sm min-h-11 w-full ${k === "cancelado" ? "btn-danger-soft" : "btn-secondary"}`}>
                      {k === "cancelado" ? <Ban size={16} aria-hidden /> : (STEP[k] ?? 0) < (STEP[o.status] ?? 0) ? <Undo2 size={16} aria-hidden /> : null} {actionLabel(o, k)}
                    </button>
                  ))}
                </div>
              ) : <button type="button" aria-expanded={false} onClick={() => setMore(true)} className="btn btn-ghost btn-sm min-h-11 w-full">Cambiar el estado a mano</button>)}
              {error && <p role="alert" className="flex gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-[13px] font-semibold text-danger"><TriangleAlert size={16} aria-hidden className="mt-0.5 flex-shrink-0" /> {error}</p>}
              {o.hasProof && o.status === "procesando" && <p className="text-[13px] leading-relaxed text-muted">{o.tiktokStep ? <>El QR de TikTok y <b className="text-ink">Marcar entregado</b> están dentro del chat.</> : isMixed(partsOf(o)) ? <>Una parte va a mano: al terminarla pulsa <b className="text-ink">Ya lo entregué</b> y añade las capturas. El resto sale solo.</> : <>Para entregarlo usa <b className="text-ink">Marcar entregado</b> dentro del chat: así le llegan el aviso y las capturas.</>}</p>}
              {o.status === "reembolsado" ? (
                <p className="rounded-xl px-3 py-2.5 text-[13px]" style={tone("pink")}><b>Reembolsado{given ? `: ${money1(given.amount, o.currency)}${given.times > 1 ? ` en ${given.times} veces` : ""}` : ""}</b>{o.refundedAt ? `${given && given.times > 1 ? ", la última" : ""} el ${formatDate(o.refundedAt)}` : ""}{o.statusNote ? ` · Motivo: ${o.statusNote}` : ""}</p>
              ) : o.hasProof && ["verificar", "procesando", "entregado"].includes(o.status) && (
                <p className="text-[13px] leading-relaxed text-muted">¿Hay que devolver el dinero? En el chat pulsa <b className="text-ink">Más → Reembolsar</b> y sube la captura de la devolución.</p>
              )}
              {o.status === "cancelado" && o.statusNote && <p className="text-[13px] text-muted">Motivo: {o.statusNote}</p>}
            </div>
          </section>

          {(data.length > 0 || notes) && (
            <section>
              <SectionTitle>Datos para la entrega</SectionTitle>
              <dl>{data.map((f) => <Field key={f.key} label={f.label} value={f.value} copy />)}{notes && <Field label="Nota del cliente" value={notes} />}</dl>
            </section>
          )}

          <section>
            <SectionTitle right={known && known.orders > 1 && <button type="button" onClick={() => onSearch(o.email)} className="min-h-9 text-[13px] font-bold text-primary underline-offset-2 hover:underline">Ver sus {known.orders} pedidos</button>}>Cliente</SectionTitle>
            <dl>
              <Field label="Nombre" value={o.customerName} />
              <Field label="Correo" value={o.email || "Sin correo"} copy={!!o.email} />
              <Field label="Teléfono" value={o.phone || "No lo dejó"} copy={!!o.phone} />
              {o.trackUrl && (
                <div className="flex min-h-12 items-center justify-between gap-3 py-2">
                  <div><dt className="text-xs text-subtle">Su página del pedido</dt><dd><a href={o.trackUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-2">Mi pedido <ExternalLink size={13} aria-hidden /></a></dd></div>
                  <CopyBtn text={o.trackUrl} label="Copiar enlace" />
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>
      <p className="mt-6 text-xs text-subtle">Creado el {formatDate(o.createdAt)}{o.updatedAt && o.updatedAt !== o.createdAt ? ` · último cambio ${formatDate(o.updatedAt)}` : ""}</p>
    </div>
  );
}

function OrderCard({ order: o, open, now, known, onToggle, onOpenChat, onFind, onSearch }: CardProps) {
  // Los avisos dependen del pedido, no del reloj: se calculan una vez por cambio.
  const warnings = useMemo(() => orderWarnings(o), [o]);
  const auto = autoTag(o, now), tags = warningTags(warnings);
  const strong = customerSignals(o, known).filter((s) => s.tone === "warn");
  return (
    <article id={`pedido-${o.dbId}`} className={`panel scroll-mt-4 overflow-hidden ${open ? "border-line-strong" : ""}`}>
      <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-card-hover lg:px-5 xl:grid-cols-[minmax(300px,1fr)_minmax(0,auto)_96px_164px]">
        <div className="min-w-0">
          <h3 className="flex items-baseline gap-2 text-[15px] [font-family:inherit]">
            {/* El botón ocupa toda la fila; el del chat va aparte, por encima. */}
            <button type="button" aria-expanded={open} onClick={() => onToggle(o.dbId)} className="min-w-0 truncate text-left font-bold text-ink after:absolute after:inset-0 after:content-['']">{o.customerName}</button>
            <span className="flex-shrink-0 text-[13px] font-semibold tabular-nums text-muted">#{o.id}</span>
          </h3>
          <p className="mt-0.5 flex gap-2 text-[13px] text-muted"><span className="truncate">{itemsText(o)}</span><span className="flex-shrink-0 text-subtle max-sm:hidden">{relativeTime(o.createdAt, now)}</span></p>
        </div>
        {/* Hasta 1280 px, las etiquetas y el chat (o WhatsApp) comparten la segunda fila; en la PC va todo en una. */}
        <div className="flex items-end justify-between gap-3 max-xl:order-last max-xl:col-span-2 xl:contents">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 max-xl:self-center xl:justify-end">
            <StatusPill status={o.status} />
            {o.newProof && <Tag t="violet" title="Tras el rechazo mandó otra captura por el chat: falta revisarla"><Receipt size={13} aria-hidden /> Mandó otra captura</Tag>}
            {tags.map((t) => <Tag key={t.key} t={t.tone} title={t.tip}><TriangleAlert size={13} aria-hidden /> {t.text}</Tag>)}
            {o.chatProblem && <Tag t="danger" title="El cliente avisó de un problema"><MessageCircleWarning size={13} aria-hidden /> Problema</Tag>}
            {o.chatUnread > 0 && <Tag t="ok" title="Mensajes sin leer"><MessageCircle size={13} aria-hidden /> {o.chatUnread}</Tag>}
            {auto && <Tag t={auto.tone} title={auto.title}><Zap size={13} aria-hidden /> {auto.text}</Tag>}
            {o.status === "procesando" && o.tiktokStep && <Tag t={TIKTOK_TAG[o.tiktokStep].tone} title={TIKTOK_TAG[o.tiktokStep].title}><QrCode size={13} aria-hidden /> {TIKTOK_TAG[o.tiktokStep].text}</Tag>}
            {strong.map((s) => <Tag key={s.key} t="warn" title={s.tip}>{s.text}</Tag>)}
            {isStalePending(o, now) && <Tag title="Ya no cuenta como pendiente en Inicio">Más de 48 h sin pagar</Tag>}
            <RegionTags items={o.items} />
            <span className="text-xs text-subtle sm:hidden">{relativeTime(o.createdAt, now)}</span>
          </div>
          <div className="flex flex-shrink-0 items-center justify-end gap-1 xl:order-last">
            <span className="relative z-10">
              {o.hasProof ? <button type="button" onClick={() => onOpenChat(o.dbId)} aria-label={`Abrir el chat del pedido #${o.id}`} className="btn btn-secondary btn-sm max-xl:min-h-11"><MessageCircle size={15} aria-hidden /> Chat</button> : <WhatsAppButton order={o} className="btn btn-secondary btn-sm max-xl:min-h-11" />}
            </span>
            <ChevronDown size={18} aria-hidden className={`mx-2 flex-shrink-0 text-subtle transition-transform max-lg:hidden ${open ? "rotate-180" : ""}`} />
          </div>
        </div>
        <div className="text-right"><p className="text-[15px] font-bold tabular-nums text-ink">{money1(o.total, o.currency)}</p><p className="text-xs text-subtle">{paymentName(o.paymentMethod)}</p></div>
      </div>
      {open && <Detail order={o} now={now} known={known} onOpenChat={onOpenChat} onFind={onFind} onSearch={onSearch} />}
    </article>
  );
}
export default memo(OrderCard);
