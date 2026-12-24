"use client";
// /libro-de-reclamaciones — formulario del Libro de Reclamaciones virtual (dic 2026). Al enviarlo, el servidor le da
// número, manda la copia por correo y avisa al equipo; aquí se muestra la hoja para imprimirla o guardarla.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { CheckCircle, History, Loader2, MailWarning, Printer } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { CONTACT_EMAIL } from "@/config/site";
import {
  DOC_TYPES, EMPTY_FORM, LIMITS, REPLY_DAYS, checkForm, clearDraft, limaDate, readDraft, saveDraft, toPayload, typedCurrency,
  type Complaint, type ComplaintForm, type FormErrors, type Supplier,
} from "@/lib/complaints";
import { toneBox } from "@/lib/tones";
import BookNotice from "./BookNotice";
import { ComplaintSheet, usePrintSheet } from "./ComplaintSheet";

const newId = () => {
  try { return crypto.randomUUID(); } catch { // sin https (red local) no existe randomUUID
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  }
};

type Key = keyof ComplaintForm;
const never = () => () => {};
// Errores que dejan de tener sentido al cambiar otra respuesta (una queja no exige producto; un adulto, apoderado).
const DEPENDS: Partial<Record<Key, Key[]>> = { kind: ["itemDescription", "amount"], minor: ["gName", "gAddress", "gPhone", "gEmail"], docType: ["docNumber"] };

export default function ComplaintsPageClient() {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const L = (es: string, en: string) => (EN ? en : es);
  const { user } = useAuth();

  const [edited, setEdited] = useState<Partial<ComplaintForm>>({});
  // Con cuenta, tu nombre, correo y teléfono ya vienen puestos (se pueden cambiar).
  const form: ComplaintForm = {
    ...EMPTY_FORM, name: user?.fullName ?? "", email: user?.email ?? "", phone: user?.phone ?? "", ...edited,
  };
  const [recovered, setRecovered] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [done, setDone] = useState<{ complaint: Complaint; emailed: boolean } | null>(null);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const attempt = useRef<{ id: string; body: string } | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const { print, blocked, portal } = usePrintSheet(EN);
  // La página se genera al publicar: la fecha de hoy se pone en el navegador, no la del día en que se publicó.
  const today = useSyncExternalStore(never, () => limaDate(new Date().toISOString(), EN, false), () => "…");

  useEffect(() => {
    let live = true;
    api<{ supplier: Supplier }>("/complaints/info").then(({ data }) => { if (live && data?.supplier) setSupplier(data.supplier); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    const draft = readDraft();
    if (draft) { setEdited(draft); setRecovered(true); }
  }, []);
  useEffect(() => { if (Object.keys(edited).length && !done) saveDraft(edited); }, [edited, done]);
  const startOver = () => { clearDraft(); setEdited({}); setErrors({}); setFailed(null); setRecovered(false); };
  useEffect(() => { if (done) { window.scrollTo({ top: 0 }); doneRef.current?.focus({ preventScroll: true }); } }, [done]);

  const set = <K extends Key>(k: K, v: ComplaintForm[K]) => {
    setEdited((f) => ({ ...f, [k]: v }));
    setErrors((e) => { const rest = { ...e }; for (const x of [k, ...(DEPENDS[k] ?? [])]) delete rest[x]; return rest; });
  };

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (sending) return;
    const bad = checkForm(form, EN);
    setErrors(bad);
    setFailed(null);
    const first = Object.keys(bad)[0];
    if (first) {
      const el = document.getElementById(`lr-${first}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.focus({ preventScroll: true });
      return;
    }
    // Mismo contenido (reintento tras un corte) = misma clave: el servidor no registra dos hojas.
    const body = JSON.stringify(toPayload(form, "", lang));
    if (attempt.current?.body !== body) attempt.current = { id: newId(), body };
    setSending(true);
    const { data, error, status } = await api<{ complaint: Complaint; emailed: boolean }>("/complaints", {
      method: "POST", body: JSON.stringify(toPayload(form, attempt.current.id, lang)),
    });
    setSending(false);
    if (data?.complaint) { clearDraft(); setDone({ complaint: data.complaint, emailed: data.emailed }); return; }
    if (status === 429) {
      setFailed(L(`Se registraron muchas hojas seguidas desde tu conexión. Espera una hora o escríbenos a ${CONTACT_EMAIL} y te ayudamos a registrarla.`,
        `Too many sheets were filed from your connection in a row. Wait an hour, or write to ${CONTACT_EMAIL} and we'll help you file it.`));
      return;
    }
    setFailed(error ?? L("No se pudo registrar. Inténtalo de nuevo.", "We couldn't register it. Please try again."));
  }

  const inputCls = "field text-base sm:text-[15px]";
  const field = (k: Key, label: string, node: React.ReactNode, hint?: string) => (
    <div>
      <label htmlFor={`lr-${k}`} className="field-label">{label}</label>
      {node}
      {errors[k] ? <p id={`lr-${k}-err`} className="field-error">{errors[k]}</p>
        : hint ? <p id={`lr-${k}-help`} className="field-help">{hint}</p> : null}
    </div>
  );
  const aria = (k: Key, hint?: string) => ({ id: `lr-${k}`, "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `lr-${k}-err` : hint ? `lr-${k}-help` : undefined });
  type TextKey = { [K in Key]: ComplaintForm[K] extends string ? K : never }[Key];
  const input = (k: TextKey, label: string, o: React.InputHTMLAttributes<HTMLInputElement> & { hint?: string } = {}) => {
    const { hint, ...rest } = o;
    return field(k, label, <input {...aria(k, hint)} value={form[k]} onChange={(e) => set(k, e.target.value as never)} className={inputCls} {...rest} />, hint);
  };
  const area = (k: "detail" | "request", label: string, max: number, rows: number, placeholder: string) => field(k, label,
    <textarea {...aria(k)} value={form[k]} maxLength={max} rows={rows} placeholder={placeholder} onChange={(e) => set(k, e.target.value)}
      className={`${inputCls} resize-y`} />);
  const choice = <K extends "kind" | "itemType" | "replyVia" | "currency">(k: K, value: ComplaintForm[K], title: string, help?: string) => {
    const on = form[k] === value;
    return (
      <label key={String(value)} className={`flex min-h-12 cursor-pointer gap-3 rounded-xl border-[1.5px] px-4 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${on ? "border-primary bg-primary-soft" : errors[k] ? "border-danger" : "border-line-strong hover:border-primary"}`}>
        <input type="radio" name={`lr-${k}`} checked={on} onChange={() => set(k, value)} className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 accent-[var(--primary)]"
          id={k === "kind" && value === "reclamo" ? "lr-kind" : undefined} aria-describedby={errors[k] ? `lr-${k}-err` : undefined} />
        <span>
          <span className="block text-[15px] font-semibold leading-snug text-ink">{title}</span>
          {help && <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{help}</span>}
        </span>
      </label>
    );
  };
  const complaintIsQueja = form.kind === "queja";
  const optional = ` ${L("(opcional)", "(optional)")}`;

  return (
    <>
      <Navbar />
      <main className="min-h-dvh bg-page">
        <div className="mx-auto max-w-[820px] px-4 py-7 sm:py-10 lg:px-8">
          {done ? (
            <div className="space-y-5">
              <div className="panel p-5 sm:p-7">
                <h1 ref={doneRef} tabIndex={-1} className="flex items-center gap-3 text-xl font-bold leading-snug text-ink md:text-2xl">
                  <CheckCircle size={28} className="flex-shrink-0 text-ok" aria-hidden />
                  <span>{L("Registramos tu hoja", "We registered your sheet")} <span className="whitespace-nowrap">{L("N.º", "No.")} {done.complaint.code}</span></span>
                </h1>
                <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
                  {done.complaint.replyVia === "letter"
                    ? L(`Te responderemos por escrito en un máximo de ${REPLY_DAYS} días hábiles, por carta a tu domicilio y también a ${done.complaint.consumer.email}.`,
                      `We'll reply in writing within ${REPLY_DAYS} working days at most, by letter to your address and also to ${done.complaint.consumer.email}.`)
                    : L(`Te responderemos por escrito en un máximo de ${REPLY_DAYS} días hábiles, a ${done.complaint.consumer.email}.`,
                      `We'll reply in writing within ${REPLY_DAYS} working days at most, to ${done.complaint.consumer.email}.`)}
                  {done.emailed && ` ${L("Ya te enviamos una copia a ese correo.", "We've already sent a copy to that email.")}`}
                </p>
                {!done.emailed && (
                  <p role="alert" className="mt-4 flex gap-2.5 rounded-xl px-4 py-3 text-sm font-medium leading-relaxed" style={toneBox("warn")}>
                    <MailWarning size={18} className="mt-0.5 flex-shrink-0" aria-hidden />
                    {L("No pudimos enviarte la copia por correo. Tu hoja sí quedó registrada: imprímela o guárdala en PDF ahora.", "We couldn't email you the copy. Your sheet is registered: print it or save it as a PDF now.")}
                  </p>
                )}
                <button type="button" onClick={() => print(done.complaint)}
                  className="btn btn-primary mt-5 w-full sm:w-auto">
                  <Printer size={18} aria-hidden /> {L("Imprimir o guardar en PDF", "Print or save as PDF")}
                </button>
                {blocked && (
                  <p role="status" className="mt-3 text-sm leading-relaxed text-ink">
                    {L("Este navegador no permite imprimir. Toma una captura de la hoja que ves abajo; no cierres la página antes de guardarla.",
                      "This browser can't print. Take a screenshot of the sheet below; don't close the page before saving it.")}
                  </p>
                )}
              </div>
              <ComplaintSheet c={done.complaint} EN={EN} />
            </div>
          ) : (
            <>
              <header className="mb-7 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
                <span className="self-start flex-shrink-0"><BookNotice big /></span>
                <div>
                  <h1 className="font-readex text-[28px] font-bold leading-tight text-ink sm:text-4xl">{L("Libro de Reclamaciones", "Complaints Book")}</h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">
                    {L("Conforme a lo establecido en el Código de Protección y Defensa del Consumidor, este establecimiento cuenta con un Libro de Reclamaciones virtual a tu disposición para registrar una queja o reclamo.",
                      "In line with Peru's Consumer Protection and Defense Code, this shop has a virtual Complaints Book (Libro de Reclamaciones) available for you to file a complaint or grievance.")}
                  </p>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">
                    {L(`Es gratis. Recibes una copia al instante y te respondemos por escrito en un máximo de ${REPLY_DAYS} días hábiles.`,
                      `It's free. You get a copy right away and we reply in writing within ${REPLY_DAYS} working days at most.`)}
                  </p>
                </div>
              </header>

              <p className="mb-6 text-[15px] leading-relaxed text-muted">
                {L("¿Es algo de un pedido en curso? También puedes escribirnos por el chat de ", "Is it about an order in progress? You can also message us in the chat on ")}
                <Link href="/mi-pedido" className="font-semibold text-primary underline underline-offset-2">{L("«Mi pedido»", "“Track my order”")}</Link>
                {L(", donde solemos resolverlo antes. No es un requisito para reclamar.", ", where we usually sort it out sooner. You don't have to do it before filing.")}
              </p>

              {recovered && (
                <div role="status" className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-2 text-sm font-medium" style={toneBox("info")}>
                  <History size={18} className="flex-shrink-0" aria-hidden /> {L("Recuperamos lo que habías escrito.", "We brought back what you had written.")}
                  <button type="button" onClick={startOver} className="min-h-11 font-bold underline underline-offset-2">{L("Empezar de nuevo", "Start over")}</button>
                </div>
              )}

              <form onSubmit={submit} noValidate className="space-y-4 sm:space-y-5">
                <Card title={L("Datos de la hoja", "Sheet details")}>
                  <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                    {[
                      [L("Proveedor", "Supplier"), supplier?.name || "KidStore"],
                      ["RUC", supplier?.ruc],
                      [L("Domicilio", "Address"), supplier?.address],
                      [L("Correo", "Email"), CONTACT_EMAIL],
                      [L("Fecha", "Date"), today],
                      [L("N.º de hoja", "Sheet no."), L("Se asigna al registrarla", "Assigned when you file it")],
                    ].filter(([, v]) => v).map(([k, v]) => (
                      <div key={k} className="flex gap-2 min-w-0">
                        <dt className="text-muted">{k}:</dt>
                        <dd className="min-w-0 break-words font-semibold text-ink">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>

                <Card title={L("¿Qué quieres registrar?", "What do you want to file?")}>
                  <div role="radiogroup" aria-label={L("Reclamo o queja", "Complaint or grievance")} aria-invalid={!!errors.kind} aria-describedby={errors.kind ? "lr-kind-err" : undefined} className="space-y-2.5">
                    {choice("kind", "reclamo", L("Reclamo", "Complaint (reclamo)"), L("No estás conforme con el producto que compraste o con el servicio que te dimos.", "You're not satisfied with the product you bought or the service we gave you."))}
                    {choice("kind", "queja", L("Queja", "Grievance (queja)"), L("Tu malestar no es por el producto o servicio, sino por otra cosa, como la forma en que te atendimos.", "It's not about the product or service but something else, such as the way we treated you."))}
                  </div>
                  {errors.kind && <p id="lr-kind-err" className="field-error">{errors.kind}</p>}
                </Card>

                <Card title={L("1. Tus datos", "1. Your details")}>
                  {input("name", L("Nombre completo", "Full name"), { autoComplete: "name", maxLength: 120 })}
                  <div className="grid grid-cols-[128px_minmax(0,1fr)] gap-3">
                    {field("docType", L("Documento", "ID document"),
                      <select id="lr-docType" value={form.docType} onChange={(e) => set("docType", e.target.value)}
                        className={inputCls}>
                        {DOC_TYPES.map((d) => <option key={d} value={d}>{EN ? ({ CE: "Foreigner's card (CE)", Pasaporte: "Passport", Otro: "Other" } as Record<string, string>)[d] ?? d : d === "CE" ? "Carné de extranjería" : d}</option>)}
                      </select>)}
                    {input("docNumber", L("Número", "Number"), { inputMode: form.docType === "DNI" || form.docType === "RUC" ? "numeric" : "text", maxLength: 24, autoComplete: "off" })}
                  </div>
                  {input("address", L("Domicilio", "Address"), { autoComplete: "street-address", maxLength: 200, placeholder: L("Calle, número, distrito y ciudad", "Street, number, district and city") })}
                  <div className="grid sm:grid-cols-2 gap-4">
                    {input("phone", L("Teléfono", "Phone"), { type: "tel", autoComplete: "tel", maxLength: 20 })}
                    {input("email", L("Correo electrónico", "Email"), { type: "email", autoComplete: "email", maxLength: 120 })}
                  </div>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink">
                    <input type="checkbox" checked={form.minor} onChange={(e) => set("minor", e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
                    {L("Soy menor de edad", "I'm under 18")}
                  </label>
                  {form.minor && (
                    <div className="space-y-4 border-l-[3px] border-primary pl-4">
                      <p className="text-[15px] font-semibold text-ink">{L("Datos de tu padre, madre o representante", "Your parent's or representative's details")}</p>
                      {input("gName", L("Nombre completo", "Full name"), { maxLength: 120, autoComplete: "off" })}
                      {input("gAddress", L("Domicilio", "Address"), { maxLength: 200, autoComplete: "off" })}
                      <div className="grid sm:grid-cols-2 gap-4">
                        {input("gPhone", L("Teléfono", "Phone"), { type: "tel", maxLength: 20, autoComplete: "off" })}
                        {input("gEmail", L("Correo electrónico", "Email"), { type: "email", maxLength: 120, autoComplete: "off", hint: L("También recibirá la copia y la respuesta.", "They'll also get the copy and the reply.") })}
                      </div>
                    </div>
                  )}
                </Card>

                <Card title={L("2. Lo que compraste", "2. What you bought")}>
                  <div role="radiogroup" aria-label={L("Producto o servicio", "Product or service")} className="grid grid-cols-2 gap-2.5">
                    {choice("itemType", "producto", L("Producto", "Product"))}
                    {choice("itemType", "servicio", L("Servicio", "Service"))}
                  </div>
                  {input("itemDescription", L("Descripción", "Description") + (complaintIsQueja ? optional : ""), { maxLength: LIMITS.description, placeholder: L("Por ejemplo: 800 pavos de Fortnite", "For example: 800 Fortnite V-Bucks") })}
                  <div className="grid sm:grid-cols-2 gap-4">
                    {input("orderRef", L("N.º de pedido", "Order number") + optional, { maxLength: 40, autoComplete: "off", hint: L("Está en el correo de tu compra.", "It's in your order email.") })}
                    {field("amount", L("Monto", "Amount") + (complaintIsQueja ? optional : ""),
                      <div className="flex gap-2">
                        <select aria-label={L("Moneda", "Currency")} value={form.currency} onChange={(e) => set("currency", e.target.value as "PEN" | "USD")}
                          className="field w-auto flex-shrink-0 text-base sm:text-[15px]">
                          <option value="PEN">S/</option><option value="USD">US$</option>
                        </select>
                        <input {...aria("amount")} value={form.amount} onChange={(e) => {
                          set("amount", e.target.value);
                          const typed = typedCurrency(e.target.value);
                          if (typed && typed !== form.currency) set("currency", typed);
                        }} inputMode="decimal" maxLength={12} placeholder="19.90" className={`${inputCls} min-w-0`} />
                      </div>)}
                  </div>
                </Card>

                <Card title={L("3. Qué pasó y qué pides", "3. What happened and what you're asking for")}>
                  {area("detail", L("Detalle", "Details"), LIMITS.detail, 6, L("Cuéntanos qué pasó, con fechas si las recuerdas.", "Tell us what happened, with dates if you remember them."))}
                  {area("request", L("Pedido", "Request"), LIMITS.request, 3, L("Qué solución esperas de nosotros.", "The solution you expect from us."))}
                  <div>
                    <p className="field-label">{L("¿Cómo quieres recibir la respuesta?", "How do you want to get our reply?")}</p>
                    <div role="radiogroup" aria-label={L("Cómo recibir la respuesta", "How to get the reply")} className="grid sm:grid-cols-2 gap-2.5">
                      {choice("replyVia", "email", L("Por correo electrónico", "By email"))}
                      {choice("replyVia", "letter", L("Por carta a mi domicilio", "By letter to my address"), L("También te la enviaremos por correo.", "We'll also email it to you."))}
                    </div>
                  </div>
                </Card>

                <Card title={L("Confirmación", "Confirmation")}>
                  <label className="flex cursor-pointer items-start gap-3 py-1 text-[15px] leading-relaxed text-ink">
                    <input {...aria("accept")} type="checkbox" checked={form.accept} onChange={(e) => set("accept", e.target.checked)} className="mt-0.5 h-5 w-5 flex-shrink-0 accent-[var(--primary)]" />
                    <span>{L("Declaro que mis datos son correctos y estoy conforme con lo que dice esta hoja.", "I declare that my details are correct and I agree with what this sheet says.")}</span>
                  </label>
                  {errors.accept && <p id="lr-accept-err" className="field-error">{errors.accept}</p>}
                  <p className="text-[13px] leading-relaxed text-muted">
                    {L("Usamos estos datos solo para atender tu hoja y los guardamos al menos 2 años, como pide la ley. Mira nuestra ", "We use these details only to handle your sheet and keep them for at least 2 years, as the law requires. See our ")}
                    <Link href="/privacy" target="_blank" className="text-primary underline underline-offset-2">{L("Política de Privacidad", "Privacy Policy")}</Link>.
                  </p>
                  {(failed || Object.values(errors).some(Boolean)) && (
                    <p role="alert" className="rounded-xl px-4 py-3 text-sm font-medium" style={toneBox("danger")}>
                      {failed ?? L("Falta completar los campos marcados en rojo.", "Please complete the fields marked in red.")}
                    </p>
                  )}
                  <button type="submit" disabled={sending}
                    className="btn btn-primary btn-lg w-full sm:w-auto">
                    {sending && <Loader2 size={18} className="animate-spin" aria-hidden />}
                    {sending ? L("Registrando…", "Filing…") : complaintIsQueja ? L("Registrar mi queja", "File my grievance") : L("Registrar mi reclamo", "File my complaint")}
                  </button>
                </Card>
              </form>

              <div className="mt-6 space-y-2 text-[13px] leading-relaxed text-muted">
                <p>* {L("La presentación de un reclamo o queja no impide acudir a otras vías de solución de controversias ni es requisito previo para presentar una denuncia ante el Indecopi.",
                  "Filing a complaint or grievance doesn't prevent you from using other ways to settle the dispute, nor is it a prerequisite for reporting to Indecopi.")}</p>
                <p>* {L("Si el formulario no te funciona, escríbenos a ", "If the form doesn't work for you, write to us at ")}
                  <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-2">{CONTACT_EMAIL}</a>
                  {L(" y te ayudamos a registrar tu hoja. Si te negamos el libro, puedes avisar a ", " and we'll help you file your sheet. If we refuse you the book, you can report it to ")}
                  <a href="mailto:libroreclamaciones@indecopi.gob.pe" className="text-primary underline underline-offset-2">libroreclamaciones@indecopi.gob.pe</a>.</p>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
      {portal}
    </>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel space-y-4 p-5 sm:p-6">
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {children}
    </section>
  );
}
