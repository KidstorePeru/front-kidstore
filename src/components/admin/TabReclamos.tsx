"use client";
// Panel → Reclamos: las hojas del Libro de Reclamaciones de la web (/libro-de-reclamaciones). Hay 15 días hábiles para
// responder por escrito. La respuesta sale por correo desde aquí y queda guardada; una hoja no se edita ni se borra.
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Building2, CheckCircle, ChevronDown, Clock, ExternalLink, Loader2, Mail, MailOpen, MessageCircle, Pencil, Printer, Send } from "lucide-react";
import { amountLabel, kindLabel, limaDate, validRuc, type Complaint, type Supplier } from "@/lib/complaints";
import { usePrintSheet } from "@/components/complaints/ComplaintSheet";

interface AdminComplaint extends Complaint {
  dueOn: string; daysLeft: number; open: boolean; copySentAt: string | null; draft: string | null; letterSentAt: string | null;
  sentBy: string | null; copyMissed: string | null; replyMissed: string | null;
}
const SENT_BY: Record<string, string> = { mail: "por correo", whatsapp: "por WhatsApp", letter: "por carta", email: "desde otro correo" };
type Filter = "open" | "done" | "all";

const card = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 16 };
const inputCls = "w-full px-3.5 py-2.5 rounded-xl text-base sm:text-[14px] text-white outline-none focus:ring-2 focus:ring-[var(--primary)] placeholder:text-white/40";
const inputBox = { background: "rgba(0,0,0,0.25)", border: "1px solid rgba(255,255,255,0.14)" };
const soft = "rgba(255,255,255,0.7)";
const dayText = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("es-PE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Cuánto queda para responder (días hábiles; no descuenta feriados: el plazo legal nunca vence antes). */
export function dueLabel(left: number): { text: string; color: string } {
  if (left < 0) return { text: "Plazo vencido", color: "#F87171" };
  if (left === 0) return { text: "Vence hoy", color: "#F87171" };
  return { text: left === 1 ? "Queda 1 día hábil" : `Quedan ${left} días hábiles`, color: left <= 3 ? "#F59E0B" : "#4ADE80" };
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
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const { print, blocked, portal } = usePrintSheet();

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), msg.ok ? 4000 : 9000);
    return () => clearTimeout(t);
  }, [msg]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin-complaints", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const rows = json.complaints as AdminComplaint[];
      setList(rows);
      setSupplier(json.supplier);
      setFilter((f) => f ?? (rows.some((c) => c.open) || rows.length === 0 ? "open" : "all"));
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "No se pudieron cargar los reclamos.", ok: false });
    }
  }, []);
  useEffect(() => {
    let alive = true;
    const run = () => { if (alive) void load(); };
    run();
    const iv = setInterval(run, 30_000);
    return () => { alive = false; clearInterval(iv); };
  }, [load]);

  async function post(c: AdminComplaint, path: "reply" | "letter" | "resend", body: Record<string, unknown>, okText: string | ((saved: AdminComplaint) => string)) {
    setBusy(c.id); setMsg(null);
    try {
      const res = await fetch(`/api/admin-complaints/${c.id}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const saved = json.complaint as AdminComplaint;
      setList((l) => l?.map((x) => (x.id === c.id ? saved : x)) ?? l);
      setMsg({ text: typeof okText === "string" ? okText : okText(saved), ok: true });
      if (path === "reply") setDrafts((d) => { const rest = { ...d.replies }; delete rest[c.id]; return { ...d, replies: rest }; });
      onChanged?.();
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : "No se pudo guardar.", ok: false });
      void load();
    } finally { setBusy(null); }
  }
  /** `sentBy`: el correo no salía y ya la enviaste por otro medio; solo se anota. */
  function sendReply(c: AdminComplaint, sentBy?: "whatsapp" | "letter" | "email") {
    const reply = (replies[c.id] ?? c.draft ?? "").trim();
    if (reply.length < 20) { setMsg({ text: "Escribe la respuesta completa: qué revisaste, qué hiciste y, si no aceptas lo que pide, por qué.", ok: false }); return; }
    if (sentBy) {
      if (!window.confirm(`¿Ya enviaste esta respuesta ${SENT_BY[sentBy]}?\n\nLa hoja N.º ${c.code} quedará como respondida con el texto que está escrito aquí. Guarda la constancia de tu envío.`)) return;
      void post(c, "reply", { reply, sentBy }, `Anotado: respuesta enviada ${SENT_BY[sentBy]}.`);
      return;
    }
    const to = [...new Set([c.consumer.email, c.guardian?.email].filter(Boolean))].join(" y ");
    if (!window.confirm(`¿Enviar esta respuesta a ${to}?\n\nEs la respuesta oficial a la hoja N.º ${c.code}: después ya no se puede cambiar.`)) return;
    void post(c, "reply", { reply }, (s) => (s.replyMissed ? `Respuesta enviada, pero a ${s.replyMissed} no le salió: abre la hoja y reenvíasela.` : `Respuesta enviada a ${to}.`));
  }

  const all = list ?? [];
  const pending = all.filter((c) => c.open);
  const shown = filter === "open" ? pending : filter === "done" ? all.filter((c) => !c.open) : all;
  const FILTERS: { id: Filter; label: string; n: number }[] = [
    { id: "open", label: "Por responder", n: pending.length }, { id: "done", label: "Respondidos", n: all.length - pending.length }, { id: "all", label: "Todos", n: all.length },
  ];

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="p-4 text-[13px] leading-relaxed space-y-1 [&_strong]:text-white" style={{ ...card, color: soft }}>
        <p className="font-bold text-white">¿Qué hago aquí?</p>
        <p>Estas son las hojas que tus clientes registran en el <a href="/libro-de-reclamaciones" target="_blank" className="underline text-white">Libro de Reclamaciones <ExternalLink size={11} className="inline" /></a> de la web.
          La ley te da <strong>15 días hábiles</strong> para responder por escrito, sin prórroga. Abre la hoja, escribe la respuesta y pulsa <strong>Enviar respuesta</strong>: le llega por correo y queda guardada.</p>
        <p>Cuenta qué revisaste y qué hiciste. Si no aceptas lo que pide, explica por qué. Las hojas no se borran: hay que guardarlas al menos 2 años.</p>
      </div>

      {supplier && <SupplierBox key={`${supplier.name}|${supplier.ruc}|${supplier.address}`} supplier={supplier}
        onSaved={(s) => { setSupplier(s); setMsg({ text: "Datos guardados. Ya salen en el Libro de Reclamaciones.", ok: true }); onChanged?.(); }}
        onError={(text) => setMsg({ text, ok: false })} />}

      <div className="flex gap-1.5 flex-wrap">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id} className="px-3 py-1.5 rounded-lg text-xs font-semibold"
            style={filter === f.id ? { background: "var(--primary)", color: "var(--on-primary)" } : { background: "rgba(255,255,255,0.04)", color: soft, border: "1px solid rgba(255,255,255,0.06)" }}>
            {f.label} <span className="opacity-70">({f.n})</span>
          </button>
        ))}
      </div>

      {msg && (
        <p role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[90] w-max max-w-[92vw] text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg"
          style={{ color: msg.ok ? "#06210f" : "#fff", background: msg.ok ? "#22C55E" : "#DC2626" }}>{msg.text}</p>
      )}

      {list === null ? <p className="text-sm" style={{ color: soft }}>Cargando…</p> : shown.length === 0 ? (
        <div className="p-8 text-center" style={card}>
          <BookOpen size={22} className="mx-auto mb-2" style={{ color: "rgba(255,255,255,0.5)" }} />
          <p className="text-sm" style={{ color: soft }}>{filter === "open" ? "No hay reclamos por responder." : "No hay hojas aquí todavía."}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((c) => {
            const due = dueLabel(c.daysLeft);
            const isOpen = openId === c.id;
            const dbId = c.item.orderRef ? findOrder(c.item.orderRef, c.consumer.email) : null;
            const missed = !!c.reply && !!c.replyMissed;
            const clientMissed = missed && c.replyMissed!.split(", ").includes(c.consumer.email);
            const letterPending = c.replyVia === "letter" && !!c.reply && !c.letterSentAt;
            return (
              <li key={c.id} style={{ ...card, ...(c.open && c.daysLeft <= 3 ? { border: `1px solid ${due.color}66` } : {}) }}>
                <button onClick={() => setOpenId(isOpen ? null : c.id)} aria-expanded={isOpen} className="w-full text-left p-4 flex items-start gap-3">
                  <span className="flex-1 min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-[14px] font-bold text-white">{kindLabel(c.kind)} N.º {c.code}</span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full"
                        style={c.open ? { color: letterPending || clientMissed ? "#F59E0B" : due.color, background: `${letterPending || clientMissed ? "#F59E0B" : due.color}1f` } : { color: "#4ADE80", background: "rgba(74,222,128,0.12)" }}>
                        {c.open ? <><Clock size={11} /> {clientMissed ? "No le llegó la respuesta" : letterPending ? "Falta enviar la carta" : due.text}</> : <><CheckCircle size={11} /> Respondido</>}
                      </span>
                    </span>
                    <span className="block text-[13px] mt-1" style={{ color: soft }}>
                      {[c.consumer.name, c.item.description, amountLabel(c.item), limaDate(c.createdAt, false, false)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <ChevronDown size={17} className={`flex-shrink-0 mt-1 transition-transform ${isOpen ? "rotate-180" : ""}`} style={{ color: soft }} />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 space-y-4 text-[13px] leading-relaxed" style={{ color: "rgba(255,255,255,0.85)" }}>
                    <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 pt-3" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                      {([
                        ["Cliente", `${c.consumer.name} · ${c.consumer.docType} ${c.consumer.docNumber}`], ["Correo", c.consumer.email], ["Teléfono", c.consumer.phone], ["Domicilio", c.consumer.address],
                        ["Padre, madre o representante", c.guardian ? `${c.guardian.name} · ${c.guardian.phone} · ${c.guardian.email} · ${c.guardian.address}` : ""],
                        [c.item.type === "servicio" ? "Servicio" : "Producto", [c.item.description, amountLabel(c.item)].filter(Boolean).join(" · ")], ["N.º de pedido", c.item.orderRef],
                        ["Responder a más tardar el", c.open ? dayText(c.dueOn) : ""],
                      ] as [string, string][]).filter(([, v]) => v).map(([k, v]) => (
                        <div key={k} className="min-w-0"><dt className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>{k}</dt><dd className="break-words text-white">{v}</dd></div>
                      ))}
                    </dl>
                    <div><p className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>Qué pasó</p><p className="whitespace-pre-line break-words text-white">{c.detail}</p></div>
                    <div><p className="text-[11px]" style={{ color: "rgba(255,255,255,0.6)" }}>Qué pide</p><p className="whitespace-pre-line break-words text-white">{c.request}</p></div>
                    <div className="flex flex-wrap gap-2">
                      {dbId && <Small onClick={() => onOpenChat(dbId)} icon={<MessageCircle size={14} />}>Abrir su pedido</Small>}
                      <Small onClick={() => print(c)} icon={<Printer size={14} />}>Imprimir hoja</Small>
                    </div>
                    {c.reply ? (
                      <div className="rounded-xl p-3.5" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)" }}>
                        <p className="flex items-center gap-1.5 text-[12px] font-bold" style={{ color: "#4ADE80" }}><Mail size={13} /> Respuesta enviada {SENT_BY[c.sentBy ?? "mail"]} el {limaDate(c.repliedAt!)}</p>
                        <p className="mt-1.5 whitespace-pre-line break-words text-white">{c.reply}</p>
                        {missed && (
                          <div className="mt-3 space-y-2">
                            <p className="text-[12px]" style={{ color: "#FBBF24" }}>A <b className="break-all">{c.replyMissed}</b> no le salió el correo.</p>
                            <div className="flex flex-wrap gap-2">
                              <Small disabled={busy === c.id} onClick={() => void post(c, "resend", {}, (s) => (s.replyMissed ? `A ${s.replyMissed} no le salió otra vez.` : "Reenviada."))} icon={<Send size={14} />}>Reenviar</Small>
                              <Small disabled={busy === c.id} icon={<CheckCircle size={14} />}
                                onClick={() => { if (window.confirm(`¿Ya le enviaste esta respuesta a ${c.replyMissed} por otro medio?`)) void post(c, "resend", { done: true }, "Anotado: ya tiene la respuesta."); }}>Ya se la envié por otro medio</Small>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label htmlFor={`rep-${c.id}`} className="block text-[13px] font-bold text-white">Tu respuesta</label>
                        {c.draft && <p className="text-[12px]" style={{ color: "#FBBF24" }}>Quedó guardada, pero su correo no salió. Revísala y vuelve a enviarla.</p>}
                        <textarea id={`rep-${c.id}`} rows={6} maxLength={5000} value={replies[c.id] ?? c.draft ?? ""} onChange={(e) => { const v = e.target.value; setDrafts((d) => ({ ...d, replies: { ...d.replies, [c.id]: v } })); }}
                          placeholder="Qué revisaste, qué solución le das y cuándo. Si no aceptas lo que pide, explica por qué." className={`${inputCls} resize-y`} style={inputBox} />
                        <button onClick={() => sendReply(c)} disabled={busy === c.id}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-60" style={{ background: "var(--primary)", color: "var(--on-primary)" }}>
                          {busy === c.id ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Enviar respuesta
                        </button>
                        {c.draft && (
                          <div className="rounded-xl p-3.5 space-y-2.5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}>
                            <p>¿El correo no sale? Revisa si <b className="text-white break-all">{c.consumer.email}</b> está bien escrito, envíale la respuesta por otro medio y anótalo aquí:</p>
                            <div className="flex flex-wrap gap-2">
                              <Small disabled={busy === c.id} onClick={() => sendReply(c, "whatsapp")} icon={<MessageCircle size={14} />}>La envié por WhatsApp</Small>
                              <Small disabled={busy === c.id} onClick={() => sendReply(c, "email")} icon={<Mail size={14} />}>La envié desde otro correo</Small>
                              <Small disabled={busy === c.id} onClick={() => sendReply(c, "letter")} icon={<MailOpen size={14} />}>La envié por carta</Small>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {c.replyVia === "letter" && (
                      <div className="rounded-xl p-3.5" style={{ background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.3)" }}>
                        <p className="flex items-start gap-1.5"><MailOpen size={15} className="mt-0.5 flex-shrink-0" style={{ color: "#F59E0B" }} />
                          <span>{c.letterSentAt ? `Carta enviada el ${limaDate(c.letterSentAt, false, false)}.` : <>Pidió la respuesta <b className="text-white">por carta</b> a: <b className="text-white">{c.consumer.address}</b>. Envíale el correo desde aquí y además la carta con el mismo texto.</>}</span></p>
                        {letterPending && <div className="mt-2.5"><Small disabled={busy === c.id} onClick={() => void post(c, "letter", {}, "Anotado: carta enviada.")} icon={<CheckCircle size={14} />}>Ya envié la carta</Small></div>}
                      </div>
                    )}
                    {(!c.copySentAt || c.copyMissed) && <p className="text-[12px]" style={{ color: "#FBBF24" }}>{c.copyMissed ? `A ${c.copyMissed} no le salió` : "No le salió"} la copia de su hoja por correo. Guárdala en PDF con «Imprimir hoja» y envíasela.</p>}
                    {blocked && <p role="status" className="text-[12px]" style={{ color: "#FBBF24" }}>Este navegador no permite imprimir: abre el panel en Chrome, Edge o Safari.</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {portal}
    </div>
  );
}

function Small({ icon, children, ...p }: { icon: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] font-semibold text-white disabled:opacity-60"
      style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>{icon} {children}</button>
  );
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
      const res = await fetch("/api/admin-complaints", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || `Error ${res.status}`);
      const saved = json.supplier as Supplier;
      setF(saved);
      if (saved.name && saved.ruc && saved.address) setEditing(false);
      onSaved(saved);
    } catch (err) { onError(err instanceof Error ? err.message : "No se pudo guardar."); } finally { setSaving(false); }
  }
  return (
    <section className="p-4" style={{ ...card, ...(complete ? {} : { background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.35)" }) }}>
      <div className="flex items-start gap-3">
        <Building2 size={18} className="flex-shrink-0 mt-0.5" style={{ color: complete ? "#93C5FD" : "#F59E0B" }} />
        <div className="flex-1 min-w-0 text-[13px] leading-relaxed" style={{ color: soft }}>
          <p className="text-[14px] font-bold text-white">{complete ? "Datos de tu negocio en el libro" : "Faltan los datos de tu negocio"}</p>
          {complete && !editing
            ? <p className="break-words">{supplier.name} · RUC {supplier.ruc} · {supplier.address}</p>
            : <p>La ley pide que cada hoja diga quién es el proveedor. Estos datos <b className="text-white">se verán en la web</b>, en el Libro de Reclamaciones.</p>}
        </div>
        {complete && !editing && <Small onClick={() => setEditing(true)} icon={<Pencil size={13} />}>Editar</Small>}
      </div>
      {editing && (
        <form onSubmit={save} className="mt-3 grid gap-3 sm:grid-cols-2">
          {([["name", "Nombre o razón social (como en SUNAT)", 150], ["ruc", "RUC (11 números)", 15], ["address", "Dirección", 200]] as const).map(([k, label, max]) => (
            <label key={k} className={`block text-[12px] font-semibold ${k === "address" ? "sm:col-span-2" : ""}`} style={{ color: soft }}>{label}
              <input value={f[k]} maxLength={max} inputMode={k === "ruc" ? "numeric" : undefined} onChange={(e) => setF((v) => ({ ...v, [k]: e.target.value }))} className={`${inputCls} mt-1`} style={inputBox} />
            </label>
          ))}
          <div className="sm:col-span-2 flex gap-2">
            <button type="submit" disabled={saving} className="px-4 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-60" style={{ background: "var(--primary)", color: "var(--on-primary)" }}>{saving ? "Guardando…" : "Guardar datos"}</button>
            {complete && <Small type="button" onClick={() => { setF(supplier); setEditing(false); }} icon={null}>Cancelar</Small>}
          </div>
        </form>
      )}
    </section>
  );
}
