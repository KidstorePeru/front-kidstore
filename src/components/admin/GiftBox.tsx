"use client";
// Regalos de la tienda de Fortnite que salen solos, dentro de un pedido (chat y pestaña Pedidos): cómo va cada uno, a quién
// va y qué se puede hacer. Cada botón actúa solo sobre SU regalo.
import { useState } from "react";
import { Gift, Loader2, TriangleAlert } from "lucide-react";
import type { ChatOrder } from "@/components/admin/AdminChat";
import { BOT_COUNT, ENOUGH_BOTS } from "@/data/fortniteBots";
import { dot, limaWhen } from "@/lib/limaWhen";
import { tone, toneBox, type Tone } from "@/lib/tones";
import {
  autoReadyText, autoTargetLines, autoValid, correctTarget, GIFT_PLATFORMS, giftLabel, giftWaits, isGiftRow, isRunning, isStuck, markAutoManual, noSlotInTime, noTimeLeft, ownerTurn, retryAuto,
  type AutoReply, type AutoRow, type AutoTarget,
} from "@/lib/autoOrders";
import { itemName } from "./chat/catalog";
import { inTime, recheck } from "./chat/net";
import { sendGift, stopGifts } from "./giftActions";
import HandPart from "./HandPart";
import { ask } from "./panel/ask";

/** Tu panel repasa el motivo de cada regalo cada 5 minutos: si en ese rato el cliente agregó otra cuenta que sí llega a tiempo, este
 *  aviso suyo ya no es cierto (la hora sí es la de ahora). */
const TOO_LATE = /\s*Ojo: el objeto sale de la tienda antes.*$/;
/** El servidor puede tardar: antes de tocar un regalo le pregunta a tu panel cómo va. */
const WAIT_MS = 55_000;
const LATE: AutoReply = { error: "No hubo respuesta a tiempo: no sabemos si se hizo. Mira cómo queda este regalo antes de repetirlo." };
const TWICE = "Si ya se lo enviaste a mano, cancela: le llegaría dos veces.";
const CLOSED = "Este pedido ya se había entregado o reembolsado antes: envíalo solo si de verdad falta.";
const platformOf = (id: string | null) => GIFT_PLATFORMS.find((p) => p.id === id);
const who = (uid: string, server: string | null) => <><b className="inline-block max-w-full break-all text-ink">{uid}</b>{server && server !== "epic" ? ` (${platformOf(server)?.label})` : ""}</>;

export default function GiftBox({ order, status, now, onHand }: { order: ChatOrder; status: string; now: number; onHand?: () => void }) {
  const rows = (order.auto ?? []).filter(isGiftRow), targets = (order.autoTargets ?? []).filter(isGiftRow);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null), [note, setNote] = useState<string | null>(null); // note: se hizo, pero hay algo que saber
  const [fix, setFix] = useState<{ key: string; uid: string; server: string; all: boolean } | null>(null); // «r12» = de ese regalo · «i34» = de ese producto, aún sin pedir · all = también los demás con ese usuario
  // El nombre sale del catálogo, no del que mandó el cliente.
  const items = order.items.map((i) => ({ ...i, name: itemName(i, order.createdAt) }));

  const paid = status === "procesando", reopened = !!(order.deliveredAt || order.refundedAt);
  const awaiting = targets.length > 0 && !reopened && ["verificar", "pendiente", "rechazado", "cancelado"].includes(status);
  const stuck = rows.filter(isStuck), running = rows.filter(isRunning);
  // Pagado, pero no se pidió ninguno (p. ej. se encendieron después). Recién confirmado aún no se sabe: se están pidiendo.
  const missing = paid && order.status === "procesando" && targets.length > 0 && !rows.length && now - Date.parse(order.updatedAt ?? order.createdAt) > 10_000;
  if (!rows.length && !awaiting && !missing) return null;

  const nameOf = (item: number) => items.find((i) => i.itemId === item)?.name ?? "Regalo";
  const withRest = paid && rows.length > 0 && !(order.auto ?? []).some((r) => !isGiftRow(r)); // si además lleva recargas, lo que va a mano se dice en su caja
  const several = items.length > 1;
  const orphan = !!order.giftOff && running.length > 0;
  const groups = new Map<string, AutoTarget[]>(); // los que van al mismo jugador se ven (y se corrigen) juntos
  for (const t of awaiting || missing ? targets : []) {
    const k = `${(t.uid ?? `?${t.raw}`).toLowerCase()}|${t.server ?? ""}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const bad = targets.some((t) => !t.uid) && (awaiting || missing);
  const cancelled = paid && rows.some((r) => r.status === "cancelled");
  const main: Tone = stuck.length || rows.some(ownerTurn) || cancelled || missing || orphan || bad ? "warn" : running.length || awaiting ? "info" : "ok";
  const closed = (r: AutoRow) => [order.deliveredAt, order.refundedAt].some((t) => !!t && Date.parse(t) > Date.parse(r.since));

  async function act(what: () => Promise<AutoReply>, tell = false) {
    setBusy(true); setError(null); setNote(null);
    const r = await inTime(what(), WAIT_MS);
    if (!r) recheck(order.dbId); // el botón queda libre, pero la pantalla vuelve a leer cómo quedó
    setBusy(false);
    if ((r ?? LATE).error) setError((r ?? LATE).error!); else { setFix(null); if (tell && r?.note) setNote(r.note); }
  }
  const btn = "btn btn-sm min-h-10 px-3 lg:min-h-9", input = "field h-10 min-h-0 px-3 py-0 lg:h-9", actions = "mt-1.5 flex flex-wrap items-center gap-2";
  const openFix = (key: string, uid: string, server: string | null) => { setError(null); setFix({ key, uid, server: server ?? "epic", all: true }); };
  /** Los que van en el mismo pedido de tu panel (salen juntos), y los que tienen ese mismo usuario por corregir (back: lib/gifts.js → wrongToo). */
  const together = (r: AutoRow) => rows.filter((x) => x !== r && isRunning(x) && r.status === "processing" && !!r.reference && x.reference === r.reference);
  const sameUser = (r: AutoRow) => rows.filter((x) => x !== r && x.uid?.toLowerCase() === r.uid?.toLowerCase() && x.server === r.server && (["queued", "processing"].includes(x.status) || (x.status === "held" && !!x.gift?.who)));
  const list = (rs: AutoRow[]) => { const all = rs.map((x) => `«${nameOf(x.item)}»`), last = all.pop() ?? ""; return all.length ? `${all.join(", ")} y ${last}` : last; };

  const send = async (r: AutoRow, o: { uid?: string; server?: string; force?: boolean; all?: boolean } = {}) => {
    const more = o.all ? sameUser(r) : [], name = nameOf(r.item), what = list([r, ...more]), to = o.uid ?? r.uid ?? "", plat = platformOf(o.server ?? r.server ?? "epic")?.label;
    const live = isRunning(r), rest = live ? together(r).filter((x) => !more.includes(x)) : [];
    if (!(await ask({ title: live ? `¿Cambiar el usuario de ${what}?` : o.force ? `¿Enviar «${name}» igual?` : `¿Enviar ${what}?`, confirm: live ? "Sí, cambiarlo" : more.length ? "Sí, enviarlos" : "Sí, enviarlo",
      body: [`${more.length ? "Irán" : "Irá"} a ${to} (${plat}).`, live && (r.status === "queued" ? "Todavía no se había pedido: saldrá con ese usuario." : "El envío de antes se cancela y se pide otra vez con ese usuario."), rest.length > 0 && `${list(rest)} ${rest.length > 1 ? "siguen" : "sigue"} con el usuario de antes.`, o.force && "Lo pagado no cubre lo que cuesta hoy ese objeto: envíalo solo si ya lo arreglaste con el cliente.", closed(r) && CLOSED, !live && TWICE].filter(Boolean).join("\n\n") }))) return;
    void act(() => sendGift(order.dbId, { row: r.id, ...o, all: more.length ? more.map((x) => x.id) : undefined }), true);
  };
  const manual = (r: AutoRow) => several && (
    <button type="button" disabled={busy} className={`${btn} btn-secondary`} onClick={async () => {
      if (await ask({ title: `¿Ya enviaste a mano «${nameOf(r.item)}»?`, confirm: "Sí, ya lo envié", body: "No volverá a salir solo. Si era lo último que faltaba, el pedido pasa a Entregado y se le avisa al cliente." })) void act(() => markAutoManual(order.dbId, r.id));
    }}>Ya lo envié a mano</button>
  );
  const stop = (r: AutoRow) => (
    <button type="button" disabled={busy} className={`${btn} btn-secondary`} onClick={async () => {
      if (await ask({ title: `¿Detener «${nameOf(r.item)}»?`, confirm: "Detener el regalo", body: [`${r.status === "queued" ? "Todavía no se había pedido:" : "Se cancela en tu panel de regalos y"} ya no saldrá solo. El pedido sigue igual y al cliente no se le avisa: después puedes volver a enviarlo, hacerlo a mano o devolverle su dinero.`,
        together(r).length > 0 && `Iba junto con ${list(together(r))}: ${together(r).length > 1 ? "esos siguen en la cola y salen solos" : "ese sigue en la cola y sale solo"}.`].filter(Boolean).join("\n\n") })) void act(() => stopGifts(order.dbId, r.id));
    }}>Detener</button>
  );
  const fixForm = (label: string, save: (uid: string, server: string) => void, hint?: string, more: AutoRow[] = []) => fix && (
    <form className={actions} onSubmit={(e) => { e.preventDefault(); save(fix.uid.trim(), fix.server); }}>
      <input autoFocus aria-label="Usuario de Fortnite correcto" placeholder="Usuario correcto" value={fix.uid} maxLength={40} autoComplete="off" spellCheck={false}
        onChange={(e) => setFix({ ...fix, uid: e.target.value })} className={`${input} w-44`} />
      <select aria-label="¿De qué plataforma es ese usuario?" value={fix.server} onChange={(e) => setFix({ ...fix, server: e.target.value })} className={`${input} w-auto`}>
        {GIFT_PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      {more.length > 0 && (
        <label className="order-first flex min-h-10 basis-full cursor-pointer items-center gap-2 text-ink lg:min-h-0">
          <input type="checkbox" checked={fix.all} onChange={(e) => setFix({ ...fix, all: e.target.checked })} className="h-4 w-4 flex-shrink-0 accent-[var(--primary)]" />
          <span className="min-w-0 break-words">También {list(more)}, {more.length > 1 ? "que tienen" : "que tiene"} el mismo usuario</span>
        </label>
      )}
      <button type="submit" disabled={busy || fix.uid.trim().length < 2} className={`${btn} btn-primary`}>{label}</button>
      <button type="button" onClick={() => setFix(null)} className={`${btn} btn-ghost`}>Cancelar</button>
      {hint && <span className="basis-full">{hint}</span>}
    </form>
  );

  /** Lo que hay que saber de ese regalo, en una o dos frases. */
  const detail = (r: AutoRow) => {
    const g = r.gift ?? {}, few = g.added && g.added < ENOUGH_BOTS ? `Solo tiene agregado${g.added > 1 ? "s" : ""} ${g.added} de los ${BOT_COUNT} bots.` : "", ahead = (t?: string | null) => (t && Date.parse(t) > now ? t : null), soon = g.leaves && isRunning(r) && Date.parse(g.leaves) - now < 48 * 3600_000;
    if (r.status === "completed") return g.sentAt || g.from ? `${g.byHand ? "A mano desde tu panel de regalos" : g.from ? `Desde ${g.from}` : "Enviado"}${g.sentAt ? ` · ${limaWhen(g.sentAt)}` : ""}` : null;
    if (r.status === "sending") return g.lostAt ? `${r.reason ?? "Tu panel de regalos no responde."} No lo envíes a mano todavía: podría llegar dos veces.` : "Está saliendo ahora: espera un minuto. No lo envíes a mano.";
    if (noSlotInTime(r)) return `Sus bots no ${g.readyAt ? `pueden enviarlo hasta ${limaWhen(g.readyAt)} y sale de la tienda ${limaWhen(g.leaves!)}` : `tendrán un envío libre antes de que salga de la tienda (${limaWhen(g.leaves!)})`}: envíalo desde otra cuenta amiga, ofrécele otro o devuélvele su dinero.`;
    if (noTimeLeft(r, now) && g.rescue) return `Te toca ${g.rescue} antes de que el objeto salga de la tienda (${limaWhen(g.leaves!)}): con la otra cuenta que agregó ya no llega.`;
    if (noTimeLeft(r, now)) return "No nos agregó a tiempo: el objeto sale de la tienda antes de cumplir las 48 h de amistad. Ofrécele otro o devuélvele su dinero.";
    if (r.status === "processing" && g.slowAt && !g.cancelling) return "Tu panel de regalos tiene detenidos los envíos: sale solo cuando se arregle. No lo envíes a mano sin pulsar antes «Detener».";
    if (!giftWaits(r)) return r.reason;
    if (ownerTurn(r)) return [g.readyAt && Date.parse(g.readyAt) > now ? `Sale solo ${limaWhen(g.readyAt)}, pero antes te toca ${dot(g.owner!)}` : `Te toca ${dot(g.owner!)} Sale solo ${g.code === "no_slots" ? "cuando se libere un envío" : "después de eso"}: no lo envíes a mano.`, soon && dot(`El objeto deja la tienda ${limaWhen(g.leaves!)}`)].filter(Boolean).join(" ");
    // `next` es cuándo tu panel lo vuelve a mirar: solo es la hora de salida si ya puede salir. Mientras no nos agregue no hay hora,
    // solo hasta cuándo puede hacerlo.
    const alone = !g.goes && (g.friend === "not_added" || g.friend === "pending_acceptance"), when = alone ? null : (!g.goes && ahead(g.readyAt)) || (g.goes || g.friend === "ready" ? ahead(g.next) : null);
    const until = alone && g.leaves ? Date.parse(g.leaves) - 48 * 3600_000 : NaN;
    const why = g.leaves && g.readyAt && Date.parse(g.readyAt) < Date.parse(g.leaves) ? r.reason?.replace(TOO_LATE, "") : r.reason;
    return [
      g.friend === "pending_acceptance" && g.accounts?.length ? `La cuenta que agregó tiene la lista de amigos llena: tiene que agregar a ${g.accounts.slice(0, 3).join(", ")}. Ya se lo dijimos en el chat.`
      : g.friend === "not_added" ? `Tiene que agregar a ${g.accounts?.length ? g.accounts.slice(0, 3).join(", ") : "una de tus cuentas"}: ya se lo dijimos en el chat.` : why,
      when ? dot(`Sale solo ${limaWhen(when)}`) : alone && "Sale solo a las 48 h de que nos agregue.",
      until > now && dot(`Para que alcance, tiene hasta ${limaWhen(until)}`),
      g.owner && `Antes te toca ${dot(g.owner)}`,
      soon && dot(`El objeto deja la tienda ${limaWhen(g.leaves!)}`),
      few,
    ].filter(Boolean).join(" ") || null;
  };

  return (
    <div className="space-y-2.5 rounded-xl px-3 py-2.5 text-[13px] leading-snug" style={{ ...toneBox(main), color: "var(--text-muted)" }}>
      <p className="flex items-center gap-1.5 font-bold text-ink"><Gift size={15} style={{ color: `var(--${main})` }} aria-hidden /> Regalo automático
        {rows.some((r) => r.simulated) && <span className="pill" style={tone("gray")}>Prueba</span>}
        {busy && <Loader2 size={13} className="animate-spin" aria-label="Guardando" />}
      </p>
      {rows.length > 0 && (
        <ul className="space-y-2.5">
          {rows.map((r) => {
            const l = orphan && isRunning(r) ? { text: "Pedido, sin confirmar", tone: "warn" as Tone } : noTimeLeft(r, now) && !noSlotInTime(r) ? { text: "Ya no da tiempo", tone: "warn" as Tone } : giftLabel(r), text = detail(r), g = r.gift ?? {};
            const open = paid && (isStuck(r) || r.status === "cancelled"), waits = paid && ((r.status === "processing" && !g.cancelling) || (r.status === "queued" && !!g.lostAt)), key = `r${r.id}`;
            return (
              <li key={r.id}>
                <span className="font-semibold text-ink">{nameOf(r.item)}</span>{": "}<span className="font-bold" style={{ color: `var(--${l.tone === "gray" ? "text-muted" : l.tone})` }}>{l.text}</span>
                {r.uid ? <> · {who(r.uid, r.server)}</> : null}
                {text && <span className="block">{text}</span>}
                {orphan && isRunning(r) && <span className="block font-semibold text-warn">El servidor no tiene la clave de tu panel de regalos: puede salir igual. Míralo allá{r.reference ? ` (pedido ${r.reference})` : ""}.</span>}
                {open && r.reference && g.check && <span className="block break-all text-xs text-subtle">En tu panel de regalos: pedido {r.reference}</span>}
                {(open || waits) && (fix?.key === key
                  ? fixForm(open ? "Corregir y enviar" : "Cambiar el usuario", (uid, server) => void send(r, { uid, server, all: fix.all }), undefined, sameUser(r))
                  : (
                    <span className={actions}>
                      {open && <button type="button" disabled={busy} onClick={() => void send(r, g.low ? { force: true } : {})} className={`${btn} ${g.check ? "btn-secondary" : "btn-primary"}`}>{g.low ? "Enviar igual" : g.check ? "Enviarlo otra vez" : r.status === "cancelled" || g.stop ? "Enviar ahora" : "Reintentar"}</button>}
                      <button type="button" disabled={busy} onClick={() => openFix(key, r.uid ?? "", r.server)} className={`${btn} btn-secondary`}>Corregir el usuario</button>
                      {waits && stop(r)}
                      {manual(r)}
                    </span>
                  ))}
              </li>
            );
          })}
        </ul>
      )}
      {awaiting && autoValid({ autoTargets: targets }) > 0 && (
        <p className="font-semibold text-info">{status === "cancelado" ? "Si lo vuelves a poner como pagado" : "Al confirmar el pago"}, {autoReadyText(autoValid({ autoTargets: targets }), items.length, true)}.</p>
      )}
      {missing && (
        <div className="flex flex-wrap items-center gap-2">
          <span>{reopened ? CLOSED : `Pagado y aún sin pedir: ${targets.length > 1 ? "estos regalos se pueden enviar solos" : "este regalo se puede enviar solo"}.`}</span>
          <button type="button" disabled={busy} className={`${btn} btn-primary`} onClick={async () => {
            if (await ask({ title: `¿Enviar ahora ${targets.length > 1 ? "los regalos" : "el regalo"} de este pedido?`, confirm: "Sí, enviar", body: [autoTargetLines(targets, items), reopened && CLOSED, TWICE].filter(Boolean).join("\n\n") })) void act(() => retryAuto(order.dbId, { only: "gifts" }));
          }}>Enviar ahora</button>
        </div>
      )}
      {[...groups].map(([k, list]) => {
        const t = list[0], key = `i${t.item}`;
        return (
          <div key={k}>
            {list.map((x) => nameOf(x.item)).join(", ")}{" → "}{t.uid ? who(t.uid, t.server) : <b className="break-all text-ink">{t.raw || "sin usuario"}</b>}
            {!t.uid && <span className="block font-semibold text-warn">Ese usuario no es válido: así no se enviará solo. Pídeselo al cliente y corrígelo.</span>}
            {list.some((x) => x.many) && <span className="block font-semibold text-warn">Está repetido y Fortnite solo deja tenerlo una vez: pregúntale para quién es cada uno. Va a mano.</span>}
            {fix?.key === key ? fixForm("Guardar", (uid, server) => void act(() => correctTarget(order.dbId, t.item, uid, server)), "Solo lo guarda en el pedido: todavía no envía nada.")
              : <span className={actions}><button type="button" disabled={busy} onClick={() => openFix(key, t.uid ?? t.raw, t.server)} className={`${btn} btn-secondary`}>Corregir el usuario</button></span>}
          </div>
        );
      })}
      {paid && stuck.some(closed) && <p className="font-semibold text-warn">Este pedido ya se había entregado o reembolsado antes: revisa si el regalo ya se envió a mano.</p>}
      {paid && stuck.length > 0 && !several && !stuck[0].gift?.check && <p>También puedes enviarlo a mano y marcar el pedido como Entregado.</p>}
      {withRest && <HandPart order={order} items={items} lead="No sale solo, va a mano" onHand={onHand} />}
      {note && <p role="status" className="font-semibold text-warn">{note}</p>}
      {error && <p role="alert" className="flex items-start gap-1.5 font-semibold text-danger"><TriangleAlert size={15} className="mt-0.5 flex-shrink-0" aria-hidden /> {error}</p>}
    </div>
  );
}
