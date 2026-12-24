"use client";
// Panel → Reclamos: las hojas del Libro de Reclamaciones de la web (/libro-de-reclamaciones). Hay 15 días hábiles para
// responder por escrito. La respuesta sale por correo desde aquí y queda guardada; una hoja no se edita ni se borra.
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Building2, CheckCircle, ChevronDown, Clock, ExternalLink, Loader2, Mail, MailOpen, MessageCircle, Pencil, Printer, Send } from "lucide-react";
import { usePrintSheet } from "@/components/complaints/ComplaintSheet";
import { amountLabel, kindLabel, limaDate, validRuc, type Complaint, type Supplier } from "@/lib/complaints";
import { tone, toneBox, type Tone } from "@/lib/tones";
import { adminFetch } from "./panel/api";
import { ask, snack } from "./panel/ask";
import { Chips, CopyBtn, Empty, Help, LoadError, Loading } from "./panel/ui";

interface AdminComplaint extends Complaint {
  dueOn: string; daysLeft: number; open: boolean; copySentAt: string | null; draft: string | null; letterSentAt: string | null;
  sentBy: string | null; copyMissed: string | null; replyMissed: string | null;
}
const SENT_BY: Record<string, string> = { mail: "por correo", whatsapp: "por WhatsApp", letter: "por carta", email: "desde otro correo" };
type Filter = "open" | "done" | "all";

const dayText = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("es-PE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Cuánto queda para responder (días hábiles; no descuenta feriados: el plazo legal nunca vence antes). */
export function dueLabel(left: number): { text: string; tone: Tone } {
  if (left < 0) return { text: "Plazo vencido", tone: "danger" };
  if (left === 0) return { text: "Vence hoy", tone: "danger" };
  return { text: left === 1 ? "Queda 1 día hábil" : `Quedan ${left} días hábiles`, tone: left <= 3 ? "warn" : "info" };
}

/** Lo que se está escribiendo vive en el panel: si vas a ver el pedido y vuelves, tu respuesta sigue ahí. */
export interface ComplaintDrafts { openId: string | null; replies: Record<string, string> }

export default function TabReclamos({ drafts, setDrafts, findOrder, onOpenChat, onChanged }: {
  drafts: ComplaintDrafts; setDrafts: React.Dispatch<React.SetStateAction<ComplaintDrafts>>;
  /** Id interno del pedido con chat que tiene ese número y ese correo (o null). */
  findOrder: (orderRef: string, email: string) => string | null;
  onOpenChat: (dbId: string) => void; onChanged?: () => void;
}) {
  const [list, setList] = useState<AdminComplaint[] | null>(null);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [filter, setFilter] = useState<Filter | null>(null); // null = aún no elegido
  const { openId, replies } = drafts;
  const setOpenId = (id: string | null) => setDrafts((d) => ({ ...d, openId: id }));
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const { print, blocked, portal } = usePrintSheet();

  const load = useCallback(async () => {
    try {
      const res = await adminFetch("/api/admin-complaints");
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const rows = json.complaints as AdminComplaint[];
      setList(rows);
      setSupplier(json.supplier); setFailed(false);
      setFilter((f) => f ?? (rows.some((c) => c.open) || rows.length === 0 ? "open" : "all"));
    } catch { setFailed(true); } // se conserva lo que ya se veía
  }, []);
  useEffect(() => {
    let alive = true;
    const run = () => { if (alive) void load(); };
    run();
    const iv = setInterval(run, 30_000);
    return () => { alive = false; clearInterval(iv); };
  }, [load]);

  async function post(c: AdminComplaint, path: "reply" | "letter" | "resend", body: Record<string, unknown>, okText: string | ((saved: AdminComplaint) => string)) {
    setBusy(c.id);
    try {
      const res = await adminFetch(`/api/admin-complaints/${c.id}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const saved = json.complaint as AdminComplaint;
      setList((l) => l?.map((x) => (x.id === c.id ? saved : x)) ?? l);
      snack({ text: typeof okText === "string" ? okText : okText(saved), ok: true });
      if (path === "reply") setDrafts((d) => { const rest = { ...d.replies }; delete rest[c.id]; return { ...d, replies: rest }; });
      onChanged?.();
    } catch (e) {
      snack({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
      void load();
    } finally { setBusy(null); }
  }
  /** `sentBy`: el correo no salía y ya la enviaste por otro medio; solo se anota. */
  async function sendReply(c: AdminComplaint, sentBy?: "whatsapp" | "letter" | "email") {
    const reply = (replies[c.id] ?? c.draft ?? "").trim();
    if (reply.length < 20) { snack({ text: "Escribe la respuesta completa: qué revisaste, qué hiciste y, si no aceptas lo que pide, por qué.", ok: false }); return; }
    if (sentBy) {
      if (!(await ask({ title: `¿Ya enviaste esta respuesta ${SENT_BY[sentBy]}?`, body: `La hoja N.º ${c.code} quedará como respondida con el texto que está escrito aquí. Guarda la constancia de tu envío.`, confirm: "Sí, ya la envié" }))) return;
      void post(c, "reply", { reply, sentBy }, `Anotado: respuesta enviada ${SENT_BY[sentBy]}.`);
      return;
    }
    const to = [...new Set([c.consumer.email, c.guardian?.email].filter(Boolean))].join(" y ");
    if (!(await ask({ title: "¿Enviar la respuesta?", body: `Le llega a ${to}.\n\nEs la respuesta oficial a la hoja N.º ${c.code}: después ya no se puede cambiar.`, confirm: "Enviar respuesta" }))) return;
    void post(c, "reply", { reply }, (s) => (s.replyMissed ? `Respuesta enviada, pero a ${s.replyMissed} no le salió: abre la hoja y reenvíasela.` : `Respuesta enviada a ${to}.`));
  }

  const all = list ?? [];
  const pending = all.filter((c) => c.open);
  const shown = filter === "open" ? pending : filter === "done" ? all.filter((c) => !c.open) : all;
  const FILTERS: { id: Filter; label: string; n: number }[] = [
    { id: "open", label: "Por responder", n: pending.length }, { id: "done", label: "Respondidos", n: all.length - pending.length }, { id: "all", label: "Todos", n: all.length },
  ];

  return (
    <div className="mx-auto max-w-[1100px] space-y-4">
      <Help title="Cómo funciona el Libro de Reclamaciones">
        <p>Son las hojas que tus clientes registran en el <a href="/libro-de-reclamaciones" target="_blank" className="font-semibold text-primary underline underline-offset-2">Libro de Reclamaciones</a> de la web. La ley te da <b>15 días hábiles</b> para responder por escrito, sin prórroga. Abre la hoja, escribe la respuesta y pulsa <b>Enviar respuesta</b>: le llega por correo y queda guardada.</p>
        <p>Cuenta qué revisaste y qué hiciste. Si no aceptas lo que pide, explica por qué. Las hojas no se borran: hay que guardarlas al menos 2 años.</p>
      </Help>

      {supplier && <SupplierBox key={`${supplier.name}|${supplier.ruc}|${supplier.address}`} supplier={supplier}
        onSaved={(s) => { setSupplier(s); snack({ text: "Datos guardados. Ya salen en el Libro de Reclamaciones.", ok: true }); onChanged?.(); }}
        onError={(text) => snack({ text, ok: false })} />}

      {list === null ? (failed ? <LoadError what="los reclamos" onRetry={() => void load()} /> : <Loading label="Cargando los reclamos…" n={3} h={84} />) : (
        <>
          <Chips label="Reclamos" value={filter ?? "open"} onChange={setFilter} options={FILTERS} />
          {!shown.length ? (
            <Empty Icon={BookOpen} title={filter === "open" ? "No hay reclamos por responder" : "No hay hojas aquí todavía"} text={filter === "open" ? "Te avisamos en cuanto un cliente registre uno." : undefined}>
              <a href="/libro-de-reclamaciones" target="_blank" className="btn btn-secondary btn-sm"><ExternalLink size={15} aria-hidden /> Ver el libro en la web</a>
            </Empty>
          ) : (
            <ul className="space-y-3">
              {shown.map((c) => {
                const due = dueLabel(c.daysLeft);
                const isOpen = openId === c.id;
                const dbId = c.item.orderRef ? findOrder(c.item.orderRef, c.consumer.email) : null;
                const missed = !!c.reply && !!c.replyMissed;
                const clientMissed = missed && c.replyMissed!.split(", ").includes(c.consumer.email);
                const letterPending = c.replyVia === "letter" && !!c.reply && !c.letterSentAt;
                const state: Tone = !c.open ? "ok" : letterPending || clientMissed ? "warn" : due.tone;
                return (
                  <li key={c.id} className="panel overflow-hidden">
                    <button type="button" onClick={() => setOpenId(isOpen ? null : c.id)} aria-expanded={isOpen} className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-card-hover lg:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                          <b className="text-[15px] text-ink">{kindLabel(c.kind)} N.º {c.code}</b>
                          <span className="pill" style={tone(state)}>{c.open ? <><Clock size={13} aria-hidden /> {clientMissed ? "No le llegó la respuesta" : letterPending ? "Falta enviar la carta" : due.text}</> : <><CheckCircle size={13} aria-hidden /> Respondido</>}</span>
                        </span>
                        <span className="mt-1 block text-[13px] text-muted">{[c.consumer.name, c.item.description, amountLabel(c.item), limaDate(c.createdAt, false, false)].filter(Boolean).join(" · ")}</span>
                      </span>
                      <ChevronDown size={18} aria-hidden className={`mt-1 flex-shrink-0 text-subtle transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                    {isOpen && (
                      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 border-t border-line-soft p-4 text-sm leading-relaxed lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:p-5">
                        <div className="space-y-5">
                          <dl className="space-y-3">
                            {([
                              ["Responder a más tardar el", c.open ? dayText(c.dueOn) : ""],
                              ["Cliente", `${c.consumer.name} · ${c.consumer.docType} ${c.consumer.docNumber}`], ["Correo", c.consumer.email], ["Teléfono", c.consumer.phone], ["Domicilio", c.consumer.address],
                              ["Padre, madre o representante", c.guardian ? `${c.guardian.name} · ${c.guardian.phone} · ${c.guardian.email} · ${c.guardian.address}` : ""],
                              [c.item.type === "servicio" ? "Servicio" : "Producto", [c.item.description, amountLabel(c.item)].filter(Boolean).join(" · ")], ["N.º de pedido", c.item.orderRef],
                            ] as [string, string][]).filter(([, v]) => v).map(([k, v]) => (
                              <div key={k} className="flex items-center justify-between gap-3">
                                <div className="min-w-0"><dt className="text-xs text-subtle">{k}</dt><dd className="break-words font-semibold text-ink [overflow-wrap:anywhere]">{v}</dd></div>
                                {(k === "Correo" || k === "Teléfono") && <CopyBtn text={v} what={k.toLowerCase()} />}
                              </div>
                            ))}
                          </dl>
                          <div className="flex flex-wrap gap-2">
                            {dbId && <Small onClick={() => onOpenChat(dbId)} icon={<MessageCircle size={15} aria-hidden />}>Abrir su pedido</Small>}
                            <Small onClick={() => print(c)} icon={<Printer size={15} aria-hidden />}>Imprimir hoja</Small>
                          </div>
                        </div>

                        <div className="space-y-5">
                          <div><h4 className="text-[13px] font-bold text-muted">Qué pasó</h4><p className="mt-1 whitespace-pre-line break-words text-ink">{c.detail}</p></div>
                          <div><h4 className="text-[13px] font-bold text-muted">Qué pide</h4><p className="mt-1 whitespace-pre-line break-words text-ink">{c.request}</p></div>
                          {c.reply ? (
                            <div className="rounded-xl p-4" style={toneBox("ok")}>
                              <p className="flex items-center gap-2 text-[13px] font-bold"><Mail size={15} aria-hidden /> Respuesta enviada {SENT_BY[c.sentBy ?? "mail"]} el {limaDate(c.repliedAt!)}</p>
                              <p className="mt-2 whitespace-pre-line break-words text-ink">{c.reply}</p>
                              {missed && (
                                <div className="mt-4 space-y-2.5">
                                  <p className="text-[13px] font-semibold text-warn">A <b className="break-all">{c.replyMissed}</b> no le salió el correo.</p>
                                  <div className="flex flex-wrap gap-2">
                                    <Small disabled={busy === c.id} onClick={() => void post(c, "resend", {}, (s) => (s.replyMissed ? `A ${s.replyMissed} no le salió otra vez.` : "Reenviada."))} icon={<Send size={15} aria-hidden />}>Reenviar</Small>
                                    <Small disabled={busy === c.id} icon={<CheckCircle size={15} aria-hidden />}
                                      onClick={async () => { if (await ask({ title: "¿Ya se la enviaste por otro medio?", body: `Se anotará que ${c.replyMissed} ya tiene esta respuesta.`, confirm: "Sí, ya la tiene" })) void post(c, "resend", { done: true }, "Anotado: ya tiene la respuesta."); }}>Ya se la envié por otro medio</Small>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div>
                              <label htmlFor={`rep-${c.id}`} className="field-label">Tu respuesta</label>
                              {c.draft && <p className="mb-2 text-[13px] font-semibold text-warn">Quedó guardada, pero su correo no salió. Revísala y vuelve a enviarla.</p>}
                              <textarea id={`rep-${c.id}`} rows={7} maxLength={5000} value={replies[c.id] ?? c.draft ?? ""} onChange={(e) => { const v = e.target.value; setDrafts((d) => ({ ...d, replies: { ...d.replies, [c.id]: v } })); }}
                                placeholder="Qué revisaste, qué solución le das y cuándo. Si no aceptas lo que pide, explica por qué." className="field resize-y" />
                              <button type="button" onClick={() => void sendReply(c)} disabled={busy === c.id} className="btn btn-primary mt-3 max-sm:w-full">
                                {busy === c.id ? <Loader2 size={16} aria-hidden className="animate-spin" /> : <Send size={16} aria-hidden />} Enviar respuesta
                              </button>
                              {c.draft && (
                                <div className="mt-4 space-y-2.5 rounded-xl bg-sunken p-4 text-[13px] text-muted">
                                  <p>¿El correo no sale? Revisa si <b className="break-all text-ink">{c.consumer.email}</b> está bien escrito, envíale la respuesta por otro medio y anótalo aquí:</p>
                                  <div className="flex flex-wrap gap-2">
                                    <Small disabled={busy === c.id} onClick={() => void sendReply(c, "whatsapp")} icon={<MessageCircle size={15} aria-hidden />}>La envié por WhatsApp</Small>
                                    <Small disabled={busy === c.id} onClick={() => void sendReply(c, "email")} icon={<Mail size={15} aria-hidden />}>La envié desde otro correo</Small>
                                    <Small disabled={busy === c.id} onClick={() => void sendReply(c, "letter")} icon={<MailOpen size={15} aria-hidden />}>La envié por carta</Small>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                          {c.replyVia === "letter" && (
                            <div className="rounded-xl p-4 text-[13px]" style={toneBox("warn")}>
                              <p className="flex items-start gap-2"><MailOpen size={17} aria-hidden className="mt-0.5 flex-shrink-0" />
                                <span className="text-ink">{c.letterSentAt ? `Carta enviada el ${limaDate(c.letterSentAt, false, false)}.` : <>Pidió la respuesta <b>por carta</b> a: <b>{c.consumer.address}</b>. Envíale el correo desde aquí y además la carta con el mismo texto.</>}</span></p>
                              {letterPending && <div className="mt-3"><Small disabled={busy === c.id} onClick={() => void post(c, "letter", {}, "Anotado: carta enviada.")} icon={<CheckCircle size={15} aria-hidden />}>Ya envié la carta</Small></div>}
                            </div>
                          )}
                          {(!c.copySentAt || c.copyMissed) && <p className="text-[13px] font-semibold text-warn">{c.copyMissed ? `A ${c.copyMissed} no le salió` : "No le salió"} la copia de su hoja por correo. Guárdala en PDF con «Imprimir hoja» y envíasela.</p>}
                          {blocked && <p role="status" className="text-[13px] font-semibold text-warn">Este navegador no permite imprimir: abre el panel en Chrome, Edge o Safari.</p>}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {portal}
    </div>
  );
}

function Small({ icon, children, ...p }: { icon: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className="btn btn-secondary btn-sm max-sm:min-h-11">{icon} {children}</button>;
}

/** Razón social, RUC y dirección: la ley pide que salgan en cada hoja. */
function SupplierBox({ supplier, onSaved, onError }: { supplier: Supplier; onSaved: (s: Supplier) => void; onError: (text: string) => void }) {
  const complete = !!(supplier.name && supplier.ruc && supplier.address);
  const [editing, setEditing] = useState(!complete);
  const [f, setF] = useState(supplier);
  const [saving, setSaving] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (f.ruc && !validRuc(f.ruc.replace(/\D/g, ""))) { onError("Revisa el RUC: son 11 números y alguno no coincide."); return; }
    setSaving(true);
    try {
      const res = await adminFetch("/api/admin-complaints", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const saved = json.supplier as Supplier;
      setF(saved);
      if (saved.name && saved.ruc && saved.address) setEditing(false);
      onSaved(saved);
    } catch (err) { onError(err instanceof Error ? err.message : "No se pudo guardar."); } finally { setSaving(false); }
  }
  return (
    <section className={`rounded-2xl border p-4 lg:px-5 ${complete ? "border-line bg-card" : ""}`} style={complete ? undefined : toneBox("warn")}>
      <div className="flex items-start gap-3">
        <Building2 size={20} aria-hidden className={`mt-0.5 flex-shrink-0 ${complete ? "text-subtle" : ""}`} />
        <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-muted">
          <h2 className="text-[15px] font-bold text-ink">{complete ? "Datos de tu negocio en el libro" : "Faltan los datos de tu negocio"}</h2>
          {complete && !editing
            ? <p className="break-words">{supplier.name} · RUC {supplier.ruc} · {supplier.address}</p>
            : <p>La ley pide que cada hoja diga quién es el proveedor. Estos datos <b className="text-ink">se verán en la web</b>, en el Libro de Reclamaciones.</p>}
        </div>
        {complete && !editing && <Small onClick={() => setEditing(true)} icon={<Pencil size={14} aria-hidden />}>Editar</Small>}
      </div>
      {editing && (
        <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
          {([["name", "Nombre o razón social (como en SUNAT)", 150], ["ruc", "RUC (11 números)", 15], ["address", "Dirección", 200]] as const).map(([k, label, max]) => (
            <label key={k} className={`block ${k === "address" ? "sm:col-span-2" : ""}`}><span className="field-label">{label}</span>
              <input value={f[k]} maxLength={max} inputMode={k === "ruc" ? "numeric" : undefined} onChange={(e) => setF((v) => ({ ...v, [k]: e.target.value }))} className="field" />
            </label>
          ))}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" disabled={saving} className="btn btn-primary">{saving ? "Guardando…" : "Guardar datos"}</button>
            {complete && <button type="button" onClick={() => { setF(supplier); setEditing(false); }} className="btn btn-ghost">Cancelar</button>}
          </div>
        </form>
      )}
    </section>
  );
}
