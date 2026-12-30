"use client";
// Todo lo del pedido para entregarlo sin salir del chat. Primero lo que hace falta para la entrega; el contacto, al final.
import { type ReactNode, useState } from "react";
import { CheckCheck, MessageCircle, TriangleAlert } from "lucide-react";
import { urlSlug } from "@/data/fortnite";
import { tone } from "@/lib/tones";
import { cleanText, deliveryFields, differentAccounts, isKnownMethod, itemDetailsLine, limaDateTime, money, orderInfoText, paymentLabel, productKind, safeItemImg, waPhone } from "../orderFields";
import { statusOf } from "../panel/status";
import { ProductThumb } from "../ProductThumb";
import { RegionTags } from "../RegionTag";
import { giftVbucks, isShopGift, type RealItem } from "./catalog";
import { oddHosts, quote } from "./claims";
import type { CustomerCard } from "./customer";
import { CopyButton, Heading, Note, type NoteInfo } from "./bits";
import type { ChatOrder } from "./types";

function Row({ label, value, copy = false, extra, mono = false }: { label: string; value: string; copy?: boolean; extra?: ReactNode; mono?: boolean }) {
  return (
    <div className="flex min-h-11 items-center gap-2 py-1.5">
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-subtle">{label}</dt>
        <dd className={`break-words text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere] ${mono ? "font-mono" : ""}`}>{value}</dd>
        {copy && label !== "Correo" && oddHosts(value).length > 0 && <dd className="mt-0.5 text-[13px] font-semibold text-danger">Enlace desconocido: no lo abras</dd>}
      </div>
      {extra}
      {copy && <CopyButton text={value} what={label} />}
    </div>
  );
}
/** Una nota larguísima no puede empujar lo que hay que entregar fuera de la pantalla. */
function Said({ text }: { text: string }) {
  const [open, setOpen] = useState(false), long = text.length > 320 || text.split("\n").length > 8;
  return (
    <>
      <p className={`mt-0.5 whitespace-pre-wrap text-sm text-ink [overflow-wrap:anywhere] ${long && !open ? "line-clamp-[8]" : ""}`}>{text}</p>
      {long && <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-h-10 items-center text-[13px] font-bold text-primary underline-offset-2 hover:underline lg:min-h-8">{open ? "Ver menos" : "Ver toda la nota"}</button>}
    </>
  );
}
const Rows = ({ children }: { children: ReactNode }) => <dl className="divide-y divide-line-soft">{children}</dl>;

export function OrderInfo({ order, status, real, notes, auto, customer, usd, onOpen }: {
  order: ChatOrder;
  status: string;
  /** Cada producto según su código (nombre, imagen y precio del catálogo). */
  real: RealItem[];
  notes: NoteInfo[];
  /** Recargas automáticas. */
  auto?: ReactNode;
  customer: CustomerCard;
  /** En dólares: lo que debería haber pagado. */
  usd: number | null;
  onOpen?: (dbId: string) => void;
}) {
  const fields = deliveryFields(order), perItem = differentAccounts(order.items);
  const said = cleanText(order.formData?.notes), wa = waPhone(order.phone), phone = cleanText(order.phone);
  const units = order.items.reduce((a, i) => a + i.quantity, 0);
  return (
    <div className="space-y-5">
      {/* La caja de recargas decide sola si tiene algo que mostrar. */}
      <div className="space-y-2 empty:hidden">
        {notes.map((n) => <Note key={n.id} note={n} />)}
        {auto}
      </div>

      {fields.length > 0 && (
        <section>
          <Heading right={<CopyButton text={orderInfoText(order, statusOf(status).label)} label="Copiar todo" />}>Para la entrega</Heading>
          <Rows>{fields.map((f) => <Row key={f.key} label={f.label} value={f.value} copy />)}</Rows>
        </section>
      )}

      {said && (
        <section className="border-l-[3px] border-[var(--accent)] pl-3">
          <Heading>Nota del cliente</Heading>
          <Said key={order.dbId} text={said} />
        </section>
      )}

      <section>
        <Heading right={fields.length ? undefined : <CopyButton text={orderInfoText(order, statusOf(status).label)} label="Copiar todo" />}>{units === 1 ? "Producto" : `Productos (${units})`}</Heading>
        <ul className="divide-y divide-line-soft">
          {order.items.map((i, n) => {
            const r = real[n], details = perItem ? itemDetailsLine(i) : "", kind = productKind(i.slug, { region: false }), gift = isShopGift(i.slug);
            return (
              <li key={i.itemId ?? n} className="flex items-start gap-3 py-2.5">
                {/* La imagen del catálogo, no la que mandó el cliente; la suya solo en un regalo que ya no está en la tienda. */}
                <ProductThumb src={r.img ?? safeItemImg(i.img)} name={r.name} size={56} detail={[kind, `×${i.quantity}`].filter(Boolean).join(" · ")} />
                <div className="min-w-0 flex-1 text-[13px]">
                  <p className="flex items-start justify-between gap-2 text-sm font-semibold leading-snug text-ink">
                    <span className="min-w-0 break-words">{r.name}</span>
                    {i.price != null && <span className="flex-shrink-0 tabular-nums">{money(i.price * i.quantity)}</span>}
                  </p>
                  {r.received && (
                    <p className="mt-0.5 flex items-start gap-1 font-semibold text-danger"><TriangleAlert size={14} aria-hidden className="mt-0.5 flex-shrink-0" />
                      <span className="min-w-0 break-words">El cliente mandó otro nombre: «{quote(r.received)}»</span></p>
                  )}
                  {i.done && <p className="mt-0.5 flex items-center gap-1 font-bold text-ok"><CheckCheck size={15} aria-hidden className="flex-shrink-0" /> Ya lo entregaste</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
                    {kind && <span>{kind}</span>}<RegionTags items={[i]} />
                  </p>
                  <p className="mt-0.5 break-words text-subtle">
                    {i.quantity > 1 ? <><b className="text-warn">{i.quantity} unidades</b> de {i.price != null ? money(i.price) : "—"} c/u</> : "1 unidad"}
                    {gift ? i.price ? ` · ${r.vbucks != null ? `${r.vbucks.toLocaleString("de-DE")} pavos` : `pagó por ${giftVbucks(i.price).toLocaleString("de-DE")} pavos`}` : "" : i.slug ? <span title="Código del producto"> · {urlSlug(i.slug)}</span> : null}
                  </p>
                  {details && (
                    <p className="mt-1.5 flex items-center gap-1 rounded-lg bg-warn-soft py-0.5 pl-2.5 font-semibold text-ink">
                      <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{details}</span><CopyButton text={details} what="los datos de este producto" />
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <Heading>Pago</Heading>
        <Rows>
          <Row label="Total" value={`${money(order.total, order.currency)} ${isKnownMethod(order.paymentMethod) ? "por" : "·"} ${paymentLabel(order.paymentMethod)}`} />
          {usd != null && <Row label="Al cambio de hoy, con comisión" value={`≈ ${money(usd, "USD")}`} />}
          <Row label="Pedido hecho (hora de Perú)" value={limaDateTime(order.createdAt) || "—"} />
        </Rows>
      </section>

      <section>
        <Heading>Cliente</Heading>
        <Rows>
          <Row label="Nombre" value={cleanText(order.customerName) || "—"} />
          {order.email && <Row label="Correo" value={order.email} copy />}
          {!phone ? <Row label="Teléfono" value="No lo dejó" /> : <Row label="Teléfono" value={phone} copy extra={wa ? (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label="Escribir por WhatsApp" title="Escribir por WhatsApp"
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-[10px] text-ok hover:bg-ok-soft lg:h-9 lg:w-9"><MessageCircle size={17} aria-hidden /></a>
          ) : undefined} />}
        </Rows>
        <Customer card={customer} guest={!!order.guest} onOpen={onOpen} />
      </section>
    </div>
  );
}

/** Sus otros pedidos: para saber con quién se trata antes de confirmar. */
function Customer({ card, guest, onOpen }: { card: CustomerCard; guest: boolean; onOpen?: (dbId: string) => void }) {
  const line = (o: ChatOrder, what?: string) => {
    const s = statusOf(o.status);
    const body = (
      <>
        <s.Icon size={16} aria-hidden className="flex-shrink-0" style={{ color: `var(--${s.tone})` }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">#{o.id} · {money(o.total, o.currency)}</span>
          <span className="block truncate text-xs text-subtle">{what ? `${what} · ${o.email ?? ""}` : `${s.label} · ${limaDateTime(o.createdAt).split(",")[0]}`}</span>
        </span>
      </>
    );
    const cls = "flex min-h-11 w-full items-center gap-2 px-1 py-1 text-left text-[13px]";
    // Los pedidos por WhatsApp no tienen chat que abrir.
    return <li key={o.dbId}>{onOpen && o.hasProof ? <button type="button" onClick={() => onOpen(o.dbId)} title={`Abrir el chat del pedido #${o.id}`} className={`${cls} rounded-lg hover:bg-card-hover`}>{body}</button> : <div className={cls}>{body}</div>}</li>;
  };
  return (
    <div className="mt-2">
      <p className="flex flex-wrap gap-1.5">
        <span className="pill" style={tone(card.total > 1 ? "primary" : "gray")}>{card.total === 1 ? "Su primer pedido" : `${card.total} pedidos`}</span>
        {card.total > 1 && card.paid > 0 && <span className="pill" style={tone("ok")}>{card.paid === 1 ? "1 pagado" : `${card.paid} pagados`}</span>}
        {card.rejected > 0 && <span className="pill" style={tone("danger")}>{card.rejected === 1 ? "1 rechazado" : `${card.rejected} rechazados`}</span>}
        {card.refunded > 0 && <span className="pill" style={tone("pink")}>{card.refunded === 1 ? "1 reembolso" : `${card.refunded} reembolsos`}</span>}
      </p>
      {guest && card.others.length > 0 && <p className="mt-2 text-[13px] font-semibold leading-snug text-warn">No inició sesión: estos pedidos son de ese correo, quizá de otra persona.</p>}
      {card.others.length > 0 && <ul className="mt-1.5" aria-label="Sus otros pedidos">{card.others.slice(0, 5).map((o) => line(o))}</ul>}
      {card.shared.length > 0 && (
        <>
          <p className="mt-2 text-[13px] font-semibold text-warn">Con otro correo:</p>
          <ul aria-label="Pedidos con otro correo">{card.shared.map((s) => line(s.order, s.what))}</ul>
        </>
      )}
    </div>
  );
}
