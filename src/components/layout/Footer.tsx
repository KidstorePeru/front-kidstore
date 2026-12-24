"use client";

import Link from "next/link";
import Image from "next/image";
import { Clock, Mail, MessageCircle } from "lucide-react";
import { useT } from "@/i18n";
import { games } from "@/data";
import { CONTACT_EMAIL, SOCIAL, WHATSAPP_DISPLAY, whatsappLink } from "@/config/site";
import { gameKey } from "@/config/visibility";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import { SeasonGreeting } from "@/seasons/decor";
import BookNotice from "@/components/complaints/BookNotice";
import { LinkIcon } from "@/components/ui/LinkPending";
import PayLogos from "@/components/ui/PayLogos";

const NETWORKS = [
  { label: "WhatsApp", href: whatsappLink(), viewBox: "0 0 24 24",
    d: "M12.04 2A10 10 0 0 0 2 12.05a10 10 0 0 0 1.4 5.13L2 22l4.95-1.38A10 10 0 0 0 22 12.05 10 10 0 0 0 12.04 2Zm5.03 13.56c-.2.58-1.2 1.1-1.65 1.17-.44.06-.99.1-1.6-.1a14.6 14.6 0 0 1-1.45-.54 11.3 11.3 0 0 1-4.45-3.93 4.9 4.9 0 0 1-1.04-2.6c-.02-.97.37-1.44.72-1.6a.64.64 0 0 1 .5-.04c.15.04.35.06.48.37.15.35.53 1.28.57 1.37.05.1.08.2.02.32-.05.1-.08.17-.17.27-.08.1-.18.22-.26.3-.09.08-.18.17-.08.34.1.17.47.77 1 1.25.7.62 1.28.82 1.47.91.18.09.29.08.4-.04.1-.12.45-.52.57-.7.12-.18.24-.15.4-.09.17.06 1.06.5 1.24.59.18.09.3.13.34.21.05.07.05.42-.14 1Z" },
  { label: "TikTok", href: SOCIAL.tiktok, viewBox: "0 0 20 22",
    d: "M16.6 5.82A4.28 4.28 0 0 1 13.6 2h-3v13.4a2.59 2.59 0 0 1-2.6 2.5 2.59 2.59 0 0 1-2.6-2.5A2.59 2.59 0 0 1 8 12.9c.28 0 .56.04.82.12V9.8A5.8 5.8 0 0 0 2 15.4a5.81 5.81 0 0 0 5.82 5.8 5.81 5.81 0 0 0 5.82-5.8V9.48a7.47 7.47 0 0 0 4.36 1.4V7.62a4.28 4.28 0 0 1-1.4-1.8Z" },
  { label: "Instagram", href: SOCIAL.instagram, viewBox: "0 0 24 24",
    d: "M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.7 4.92 4.92.06 1.27.07 1.65.07 4.85 0 3.2-.01 3.58-.07 4.85-.15 3.22-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07-3.2 0-3.58-.01-4.85-.07-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12c0-3.2.01-3.58.07-4.85C2.38 3.86 3.9 2.31 7.15 2.16 8.42 2.17 8.8 2.16 12 2.16ZM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.7.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.2-4.35-2.62-6.78-6.98-6.98C15.67.01 15.26 0 12 0Zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z" },
  { label: "Facebook", href: SOCIAL.facebook, viewBox: "0 0 24 24",
    d: "M24 12c0-6.63-5.37-12-12-12S0 5.37 0 12c0 5.99 4.39 10.95 10.13 11.85V15.47H7.08V12h3.05V9.36c0-3.01 1.79-4.67 4.53-4.67 1.31 0 2.68.23 2.68.23v2.95h-1.51c-1.49 0-1.95.92-1.95 1.87V12h3.33l-.53 3.47h-2.8v8.38C19.61 22.95 24 17.99 24 12Z" },
  { label: "Discord", href: SOCIAL.discord, viewBox: "0 0 24 24",
    d: "M20.32 4.37A19.8 19.8 0 0 0 15.44 3c-.21.38-.46.89-.63 1.29a18.4 18.4 0 0 0-5.6 0A13 13 0 0 0 8.57 3 19.7 19.7 0 0 0 3.7 4.37 20.6 20.6 0 0 0 .1 17.77a19.9 19.9 0 0 0 6.07 3.06 14 14 0 0 0 1.27-2.07 12.9 12.9 0 0 1-2-.96l.49-.38a14.2 14.2 0 0 0 12.14 0l.49.38c-.64.38-1.31.7-2 .96.37.73.8 1.42 1.27 2.07a19.8 19.8 0 0 0 6.07-3.06A20.5 20.5 0 0 0 20.32 4.37ZM8.02 15.08c-1.18 0-2.15-1.09-2.15-2.42s.95-2.42 2.15-2.42 2.17 1.09 2.15 2.42c0 1.33-.95 2.42-2.15 2.42Zm7.97 0c-1.18 0-2.15-1.09-2.15-2.42s.95-2.42 2.15-2.42 2.17 1.09 2.15 2.42c0 1.33-.95 2.42-2.15 2.42Z" },
];

const LINK = "relative inline-flex min-h-10 items-center text-sm text-muted transition-colors hover:text-primary hover:underline lg:min-h-8";
const LEGAL = "relative inline-flex min-h-10 items-center transition-colors hover:text-primary hover:underline lg:min-h-8";
/** Al lado del texto y fuera de su caja: al salir no mueve nada. */
const Opening = () => <LinkIcon size={14} className="absolute left-full ml-1.5 text-primary" />;
const TITLE = "mb-2 text-[15px] font-semibold text-ink";

function LinkColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <nav aria-label={title}>
      <h2 className={TITLE}>{title}</h2>
      <ul>{links.map(([text, href]) => <li key={href}><Link href={href} className={LINK}>{text}<Opening /></Link></li>)}</ul>
    </nav>
  );
}

export default function Footer() {
  const t = useT();
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  const topGames = games.filter((g) => isVisible(gameKey(g.slug))).slice(0, 5);
  const [, contact, howToBuy, track, reviews] = t.footer.supportLinks;
  const [terms, privacy, refunds] = t.footer.legalLinks;

  return (
    <footer className="season-footer relative overflow-hidden border-t border-line bg-surface">
      <div className="mx-auto max-w-[1400px] px-4 pb-6 pt-10 lg:px-6 lg:pt-14">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,1.25fr)] lg:gap-x-10">
          <div className="col-span-2 lg:col-span-1">
            <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={161} height={42} className="h-[42px] w-auto" />
            <p className="mt-3 max-w-[300px] text-sm leading-relaxed text-muted">{t.footer.tagline}</p>
            <ul className="mt-4 flex flex-wrap gap-2" aria-label={t.footer.followUs}>
              {NETWORKS.map((s) => (
                <li key={s.label}>
                  <a href={s.href} aria-label={s.label} title={s.label} target="_blank" rel="noopener noreferrer"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-card text-muted transition-colors hover:border-primary hover:text-primary">
                    <svg viewBox={s.viewBox} className="h-[18px] w-[18px]" fill="currentColor" aria-hidden><path d={s.d} /></svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <LinkColumn title={t.footer.store} links={[[t.footer.storeLinks[0], "/games"], ...topGames.map((g): [string, string] => [g.name, `/games/${g.slug}`])]} />
          <LinkColumn title={t.footer.support} links={[[track, "/mi-pedido"], [howToBuy, "/#como-comprar"], [EN ? "Common questions" : "Preguntas frecuentes", "/faq"], [reviews, "/resenas"], [contact, "/contact"]]} />

          <div className="col-span-2 lg:col-span-1">
            <h2 className={TITLE}>{t.footer.contact}</h2>
            <ul className="text-sm text-muted">
              <li>
                <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={`${LINK} gap-2.5`}>
                  <MessageCircle size={17} className="flex-shrink-0 text-primary" aria-hidden /> <span className="whitespace-nowrap">{WHATSAPP_DISPLAY}</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className={`${LINK} gap-2.5`}>
                  <Mail size={17} className="flex-shrink-0 text-primary" aria-hidden /> <span className="[overflow-wrap:anywhere]">{CONTACT_EMAIL}</span>
                </a>
              </li>
              <li className="flex items-start gap-2.5 py-1.5">
                <Clock size={17} className="mt-0.5 flex-shrink-0 text-primary" aria-hidden />
                <span className="leading-relaxed">
                  {EN ? "Mon–Fri 9 AM – 11 PM" : "Lun–Vie de 9 a. m. a 11 p. m."}<br />
                  {EN ? "Sat–Sun 2 PM – 11 PM" : "Sáb–Dom de 2 p. m. a 11 p. m."}<br />
                  <span className="text-[13px] text-subtle">{EN ? "Lima, Peru time" : "Hora de Lima, Perú"}</span>
                </span>
              </li>
            </ul>
            {/* Aviso obligatorio (Código de Consumo, art. 151): siempre visible y con enlace al libro. */}
            <Link href="/libro-de-reclamaciones" aria-label={t.footer.complaintsBook} className="lift mt-3 inline-block rounded-lg"><BookNotice /></Link>
          </div>
        </div>

        <div className="mt-9 border-t border-line pt-6">
          <h2 className="sr-only font-semibold">{t.footer.paymentMethods}</h2>
          <PayLogos className="lg:justify-center" />
        </div>

        <SeasonGreeting />

        <div className="mt-6 flex flex-col items-start gap-x-8 gap-y-2 border-t border-line pt-5 text-[13px] text-muted lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label={t.footer.legal} className="flex flex-wrap gap-x-5 lg:order-2">
            <Link href="/terms" className={LEGAL}>{terms}<Opening /></Link>
            <Link href="/privacy" className={LEGAL}>{privacy}<Opening /></Link>
            <Link href="/refunds" className={LEGAL}>{refunds}<Opening /></Link>
            <Link href="/libro-de-reclamaciones" className={LEGAL}>{t.footer.complaintsBook}<Opening /></Link>
          </nav>
          <p suppressHydrationWarning>© {new Date().getFullYear()} {t.footer.copyright}</p>
        </div>
      </div>
    </footer>
  );
}
