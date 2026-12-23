"use client";
// La hoja de reclamación (Anexo I del reglamento), igual para el cliente y para el panel. Siempre en papel blanco:
// es la misma que se imprime (o se guarda en PDF).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { amountLabel, kindLabel, limaDate, type Complaint } from "@/lib/complaints";

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  if (children === "" || children === null || children === undefined) return null;
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[130px_minmax(0,1fr)] gap-x-3 py-1 text-[13px] leading-relaxed">
      <dt style={{ color: "#5E6578" }}>{k}</dt>
      <dd className="break-words whitespace-pre-line font-medium" style={{ color: "#171B2A" }}>{children}</dd>
    </div>
  );
}
function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-4 sm:px-6 py-3.5" style={{ borderTop: "1px solid #D9DDE8", breakInside: "avoid" }}>
      <h3 className="text-[12px] font-bold uppercase tracking-wide mb-1" style={{ color: "#4B32A0" }}>{title}</h3>
      <dl>{children}</dl>
    </section>
  );
}

export function ComplaintSheet({ c, EN = false }: { c: Complaint; EN?: boolean }) {
  const L = (es: string, en: string) => (EN ? en : es);
  return (
    <article className="rounded-xl overflow-hidden text-left" style={{ background: "#FFFFFF", border: "1px solid #C4C9D8", color: "#171B2A" }}>
      <header className="px-4 sm:px-6 py-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <div>
          <p className="text-[12px] font-semibold" style={{ color: "#5E6578" }}>{L("Libro de Reclamaciones", "Complaints Book (Libro de Reclamaciones)")} · {c.book}</p>
          <h2 className="text-lg font-bold" style={{ color: "#171B2A" }}>{L("Hoja de reclamación", "Complaint sheet")} <span className="whitespace-nowrap">{L("N.º", "No.")} {c.code}</span></h2>
        </div>
        <p className="text-[13px]" style={{ color: "#5E6578" }}>{limaDate(c.createdAt, EN)}</p>
      </header>
      <Part title={L("Proveedor", "Supplier")}>
        <Row k={L("Nombre", "Name")}>{c.supplier.name || "KidStore"}</Row>
        <Row k="RUC">{c.supplier.ruc}</Row>
        <Row k={L("Domicilio", "Address")}>{c.supplier.address}</Row>
        <Row k="Web">www.kidstoreperu.com</Row>
      </Part>
      <Part title={L("1. Identificación del consumidor", "1. Consumer details")}>
        <Row k={L("Nombre", "Name")}>{c.consumer.name}</Row>
        <Row k={L("Documento", "ID document")}>{c.consumer.docType} {c.consumer.docNumber}</Row>
        <Row k={L("Domicilio", "Address")}>{c.consumer.address}</Row>
        <Row k={L("Teléfono", "Phone")}>{c.consumer.phone}</Row>
        <Row k={L("Correo", "Email")}>{c.consumer.email}</Row>
        {c.guardian && <Row k={L("Padre, madre o representante", "Parent or representative")}>{[c.guardian.name, c.guardian.address, c.guardian.phone, c.guardian.email].join("\n")}</Row>}
      </Part>
      <Part title={L("2. Identificación del bien contratado", "2. Product or service")}>
        <Row k={c.item.type === "servicio" ? L("Servicio", "Service") : L("Producto", "Product")}>{c.item.description || "—"}</Row>
        <Row k={L("N.º de pedido", "Order no.")}>{c.item.orderRef}</Row>
        <Row k={L("Monto", "Amount")}>{amountLabel(c.item)}</Row>
      </Part>
      <Part title={L("3. Detalle y pedido del consumidor", "3. Details and request")}>
        <Row k={L("Tipo", "Type")}>{kindLabel(c.kind, EN)}</Row>
        <Row k={L("Detalle", "Details")}>{c.detail}</Row>
        <Row k={L("Pedido", "Request")}>{c.request}</Row>
        <Row k={L("Respuesta por", "Reply by")}>{c.replyVia === "letter" ? L("Carta a su domicilio", "Letter to their address") : L("Correo electrónico", "Email")}</Row>
        <Row k={L("Conformidad", "Agreement")}>{L("El consumidor confirmó que sus datos son correctos y que está conforme con lo escrito en esta hoja.", "The consumer confirmed that their details are correct and that they agree with what this sheet says.")}</Row>
      </Part>
      <Part title={L("4. Observaciones y acciones adoptadas por el proveedor", "4. Supplier's remarks and actions taken")}>
        {c.reply && c.repliedAt
          ? <><Row k={L("Fecha", "Date")}>{limaDate(c.repliedAt, EN, false)}</Row><Row k={L("Respuesta", "Reply")}>{c.reply}</Row></>
          : <p className="text-[13px] py-1" style={{ color: "#5E6578" }}>{L("Pendiente de respuesta.", "Awaiting reply.")}</p>}
      </Part>
      <footer className="px-4 sm:px-6 py-3.5 space-y-1 text-[11px] leading-relaxed" style={{ borderTop: "1px solid #D9DDE8", background: "#F6F7FB", color: "#5E6578" }}>
        <p>* {L("La presentación de un reclamo o queja no impide acudir a otras vías de solución de controversias ni es requisito previo para presentar una denuncia ante el Indecopi.",
          "Filing a complaint or grievance doesn't prevent you from using other ways to settle the dispute, nor is it a prerequisite for reporting to Indecopi.")}</p>
        <p>* {L("El proveedor debe dar respuesta al reclamo o queja en un plazo no mayor a quince (15) días hábiles, el cual es improrrogable.",
          "The supplier must reply to the complaint or grievance within fifteen (15) working days at most, and this term cannot be extended.")}</p>
      </footer>
    </article>
  );
}

/**
 * Imprimir una hoja: se copia suelta en <body> (oculta en pantalla) y, al imprimir, solo se ve ella (globals.css, .print-sheet).
 * `print(hoja)` abre el diálogo de impresión, que también sirve para guardarla en PDF. El navegador de algunas apps
 * (TikTok, Instagram…) ignora window.print(): entonces `blocked` = true, para decirle al cliente qué hacer.
 */
export function usePrintSheet(EN = false) {
  const [c, setC] = useState<Complaint | null>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!c) return;
    const title = document.title;
    document.title = `Hoja de reclamación ${c.code}`; // nombre del PDF
    let opened = false;
    const before = () => { opened = true; };
    const done = () => setC(null);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", done);
    let check: ReturnType<typeof setTimeout>;
    const t = setTimeout(() => {
      try { window.print(); } catch { /* igual que si no hiciera nada */ }
      check = setTimeout(() => { if (!opened) { setC(null); setBlocked(true); } }, 1500);
    }, 50);
    return () => {
      clearTimeout(t); clearTimeout(check);
      window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", done);
      document.title = title;
    };
  }, [c]);
  const print = (sheet: Complaint) => { setBlocked(false); setC(sheet); };
  return { print, blocked, portal: c ? createPortal(<div className="print-sheet"><ComplaintSheet c={c} EN={EN} /></div>, document.body) : null };
}
