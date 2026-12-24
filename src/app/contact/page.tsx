"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight, CircleHelp, Clock, Mail, PackageSearch } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { usePreferences } from "@/context/PreferencesContext";
import { CONTACT_EMAIL, SOCIAL, WHATSAPP_DISPLAY, whatsappLink } from "@/config/site";
import { HOURS, limaClock, openingLabel } from "@/lib/serviceHours";
import { useServiceHours } from "@/lib/useServiceHours";
import { tone } from "@/lib/tones";
import { SeasonSky } from "@/seasons/decor";

// Dibujo blanco sobre el color de cada red: se ve igual en claro y en oscuro.
const WHATSAPP = "M12.04 2A10 10 0 0 0 2 12.05a10 10 0 0 0 1.4 5.13L2 22l4.95-1.38A10 10 0 0 0 22 12.05 10 10 0 0 0 12.04 2Zm5.03 13.56c-.2.58-1.2 1.1-1.65 1.17-.44.06-.99.1-1.6-.1a14.6 14.6 0 0 1-1.45-.54 11.3 11.3 0 0 1-4.45-3.93 4.9 4.9 0 0 1-1.04-2.6c-.02-.97.37-1.44.72-1.6a.64.64 0 0 1 .5-.04c.15.04.35.06.48.37.15.35.53 1.28.57 1.37.05.1.08.2.02.32-.05.1-.08.17-.17.27-.08.1-.18.22-.26.3-.09.08-.18.17-.08.34.1.17.47.77 1 1.25.7.62 1.28.82 1.47.91.18.09.29.08.4-.04.1-.12.45-.52.57-.7.12-.18.24-.15.4-.09.17.06 1.06.5 1.24.59.18.09.3.13.34.21.05.07.05.42-.14 1Z";
const NETWORKS = [
  { name: "Discord",   es: "Servidor de la comunidad", en: "Community server", href: SOCIAL.discord,   color: "#5865F2", svg: "M20.32 4.37A19.8 19.8 0 0 0 15.44 3c-.21.38-.46.89-.63 1.29a18.4 18.4 0 0 0-5.6 0A13 13 0 0 0 8.57 3 19.7 19.7 0 0 0 3.7 4.37 20.6 20.6 0 0 0 .1 17.77a19.9 19.9 0 0 0 6.07 3.06 14 14 0 0 0 1.27-2.07 12.9 12.9 0 0 1-2-.96l.49-.38a14.2 14.2 0 0 0 12.14 0l.49.38c-.64.38-1.31.7-2 .96.37.73.8 1.42 1.27 2.07a19.8 19.8 0 0 0 6.07-3.06A20.5 20.5 0 0 0 20.32 4.37ZM8.02 15.08c-1.18 0-2.15-1.09-2.15-2.42s.95-2.42 2.15-2.42 2.17 1.09 2.15 2.42c0 1.33-.95 2.42-2.15 2.42Zm7.97 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.42 2.15-2.42 2.17 1.09 2.15 2.42c0 1.33-.95 2.42-2.15 2.42Z" },
  { name: "Instagram", es: "@kidstore.peru", en: "@kidstore.peru", href: SOCIAL.instagram, color: "#D62976", svg: "M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.7 4.92 4.92.06 1.27.07 1.65.07 4.85 0 3.2-.01 3.58-.07 4.85-.15 3.22-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07-3.2 0-3.58-.01-4.85-.07-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12c0-3.2.01-3.58.07-4.85C2.38 3.86 3.9 2.31 7.15 2.16 8.42 2.17 8.8 2.16 12 2.16ZM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.7.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.2-4.35-2.62-6.78-6.98-6.98C15.67.01 15.26 0 12 0Zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z" },
  { name: "Facebook",  es: "KidStorePeru", en: "KidStorePeru", href: SOCIAL.facebook, color: "#1465D8", svg: "M24 12c0-6.63-5.37-12-12-12S0 5.37 0 12c0 5.99 4.39 10.95 10.13 11.85V15.47H7.08V12h3.05V9.36c0-3.01 1.79-4.67 4.53-4.67 1.31 0 2.68.23 2.68.23v2.95h-1.51c-1.49 0-1.95.92-1.95 1.87V12h3.33l-.53 3.47h-2.8v8.38C19.61 22.95 24 17.99 24 12Z" },
  { name: "TikTok",    es: "@kidstore.peru", en: "@kidstore.peru", href: SOCIAL.tiktok, color: "#000", svg: "M16.6 5.82A4.28 4.28 0 0 1 13.6 2h-3v13.4a2.59 2.59 0 0 1-2.6 2.5 2.59 2.59 0 0 1-2.6-2.5A2.59 2.59 0 0 1 8 12.9c.28 0 .56.04.82.12V9.8A5.8 5.8 0 0 0 2 15.4a5.81 5.81 0 0 0 5.82 5.8 5.81 5.81 0 0 0 5.82-5.8V9.48a7.47 7.47 0 0 0 4.36 1.4V7.62a4.28 4.28 0 0 1-1.4-1.8Z" },
];

function Logo({ svg, color, size = 48 }: { svg: string; color: string; size?: number }) {
  return (
    <span className="flex flex-shrink-0 items-center justify-center rounded-xl" style={{ background: color, width: size, height: size, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.22)" }}>
      <svg viewBox="0 0 24 24" width={size * 0.46} height={size * 0.46} fill="#fff" aria-hidden><path d={svg} /></svg>
    </span>
  );
}

export default function ContactPage() {
  const EN = usePreferences().lang === "EN";
  return (
    <>
      <Navbar />
      <main className="min-h-dvh bg-page">
        <div className="mx-auto max-w-[1240px] px-4 py-7 sm:py-10 lg:px-8">
          <header className="season-band season-band--pad">
            <SeasonSky variant="band" />
            <h1 className="season-title font-readex text-[28px] font-bold leading-tight text-ink sm:text-4xl">{EN ? "How can we help you?" : "¿Cómo podemos ayudarte?"}</h1>
            <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
              {EN ? "Questions about orders, payments or anything else: talk to a person from our team." : "Dudas sobre pedidos, pagos o cualquier otra cosa: te responde una persona de nuestro equipo."}
            </p>
            <OpenNow EN={EN} className="mt-4 w-fit lg:hidden" />
          </header>

          <div className="mt-6 grid gap-4 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
            <div className="space-y-4">
              <Link href="/mi-pedido" className="panel lift flex items-center gap-4 border-primary p-5 sm:p-6">
                <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary"><PackageSearch size={24} aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold text-ink">{EN ? "Already placed an order?" : "¿Ya hiciste un pedido?"}</span>
                  <span className="mt-0.5 block text-[15px] leading-relaxed text-muted">
                    {EN ? "Message us in your order chat (“Track my order”): we already have all your order details there." : "Escríbenos en el chat de «Mi pedido»: ahí ya tenemos todos los datos de tu pedido."}
                  </span>
                </span>
                <ArrowRight size={20} className="flex-shrink-0 text-primary" aria-hidden />
              </Link>

              <div className="grid gap-4 sm:grid-cols-2">
                <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="panel lift flex items-center gap-4 p-5">
                  <Logo svg={WHATSAPP} color="#128C7E" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold text-ink">WhatsApp</span>
                    <span className="block text-sm font-semibold text-ink">{WHATSAPP_DISPLAY}</span>
                    <span className="block text-[13px] text-muted">{EN ? "Usually the fastest" : "Suele ser lo más rápido"}</span>
                  </span>
                  <ChevronRight size={18} className="flex-shrink-0 text-subtle" aria-hidden />
                </a>
                <a href={`mailto:${CONTACT_EMAIL}`} className="panel lift flex items-center gap-4 p-5">
                  <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"><Mail size={22} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold text-ink">{EN ? "Email" : "Correo"}</span>
                    <span className="block text-sm font-semibold text-ink [overflow-wrap:anywhere]">{CONTACT_EMAIL}</span>
                  </span>
                  <ChevronRight size={18} className="flex-shrink-0 text-subtle" aria-hidden />
                </a>
              </div>

              <section className="pt-3">
                <h2 className="mb-3 text-[17px] font-bold text-ink">{EN ? "Our networks" : "Nuestras redes"}</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {NETWORKS.map((n) => (
                    <li key={n.name}>
                      <a href={n.href} target="_blank" rel="noopener noreferrer" className="panel lift flex min-h-[72px] items-center gap-3.5 px-4 py-3">
                        <Logo svg={n.svg} color={n.color} size={42} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-bold text-ink">{n.name}</span>
                          <span className="block text-[13px] text-muted">{EN ? n.en : n.es}</span>
                        </span>
                        <ChevronRight size={18} className="flex-shrink-0 text-subtle" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <aside className="space-y-4">
              <Hours EN={EN} />
              <nav aria-label={EN ? "More help" : "Más ayuda"} className="panel divide-y divide-line-soft overflow-hidden">
                <Link href="/faq" className="flex items-center gap-3.5 p-4 hover:bg-card-hover">
                  <CircleHelp size={21} className="flex-shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-ink">{EN ? "Frequently asked questions" : "Preguntas frecuentes"}</span>
                    <span className="block text-[13px] text-muted">{EN ? "Your answer may already be there" : "Quizás tu respuesta ya está ahí"}</span></span>
                  <ChevronRight size={18} className="flex-shrink-0 text-subtle" aria-hidden />
                </Link>
                <Link href="/libro-de-reclamaciones" className="flex items-center gap-3.5 p-4 hover:bg-card-hover">
                  <BookOpen size={21} className="flex-shrink-0 text-primary" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold text-ink">{EN ? "Complaints Book" : "Libro de Reclamaciones"}</span>
                    <span className="block text-[13px] text-muted">{EN ? "To file a formal complaint" : "Para dejar un reclamo formal"}</span></span>
                  <ChevronRight size={18} className="flex-shrink-0 text-subtle" aria-hidden />
                </Link>
              </nav>
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

const hour = (h: number, EN: boolean) => `${h % 12 || 12}:00 ${EN ? (h < 12 ? "AM" : "PM") : (h < 12 ? "a. m." : "p. m.")}`;

/** Si ahora mismo estamos atendiendo y, si no, cuándo abrimos. */
function OpenNow({ EN, className }: { EN: boolean; className: string }) {
  const now = useServiceHours();
  return (
    <p className={`flex min-h-10 items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-semibold ${className}`} style={now ? tone(now.open ? "ok" : "warn") : { background: "var(--sunken)" }}>
      {now && <>
        <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-current" aria-hidden />
        {now.open ? (EN ? "We're open right now" : "Ahora estamos atendiendo") : (EN ? `Closed. We open ${openingLabel(now.next, true)}` : `Cerrado. Abrimos ${openingLabel(now.next, false)}`)}
      </>}
    </p>
  );
}

/** El horario de verdad (lib/serviceHours). */
function Hours({ EN }: { EN: boolean }) {
  const now = useServiceHours();
  const [today] = useState(() => Date.now());
  const weekend = now ? [0, 6].includes(limaClock(today).day) : null;
  const rows = [
    { days: EN ? "Monday to Friday" : "Lunes a viernes", h: HOURS[1], today: weekend === false },
    { days: EN ? "Saturday and Sunday" : "Sábado y domingo", h: HOURS[6], today: weekend === true },
  ];
  return (
    <section className="panel p-5">
      <h2 className="flex items-center gap-2.5 text-[17px] font-bold text-ink"><Clock size={20} className="text-primary" aria-hidden /> {EN ? "Business hours" : "Horario de atención"}</h2>
      <OpenNow EN={EN} className="mt-3 max-lg:hidden" />
      <dl className="mt-4 space-y-3">
        {rows.map((r) => (
          <div key={r.days}>
            <dt className="text-[13px] text-muted">{r.days}{r.today && <span className="font-semibold text-primary"> · {EN ? "today" : "hoy"}</span>}</dt>
            <dd className="text-[15px] font-semibold text-ink">{hour(r.h[0], EN)} – {hour(r.h[1], EN)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">
        {EN ? "Peru time. You can order at any hour: outside these hours your order is saved and we handle it when we open." : "Hora de Perú. Puedes comprar a cualquier hora: fuera de este horario tu pedido queda registrado y lo atendemos al abrir."}
      </p>
    </section>
  );
}
