import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LinkIcon } from "@/components/ui/LinkPending";
import Reveal from "@/components/ui/Reveal";

export default function HowToBuy({ EN }: { EN: boolean }) {
  const steps = [
    { title: EN ? "Choose your top-up" : "Elige tu recarga",
      text: EN ? "Pick the game and the amount. You don't need an account." : "Elige el juego y la cantidad. No necesitas crear una cuenta." },
    { title: EN ? "Pay and send your receipt" : "Paga y envía tu comprobante",
      text: EN ? "Yape, Plin and more. Our team checks it." : "Yape, Plin y más. Nuestro equipo lo revisa." },
    { title: EN ? "Get it and follow your order" : "Recíbelo y sigue tu pedido",
      text: EN ? "We let you know at every step until it's delivered." : "Te avisamos en cada paso hasta la entrega." },
  ];
  return (
    <div className="border-y border-line-soft bg-card">
      <div className="mx-auto max-w-[1400px] px-4 py-10 lg:px-6 lg:py-14">
        <section id="como-comprar" className="season-section season-grid scroll-mt-32" aria-labelledby="how-title">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <h2 id="how-title" className="section-title">{EN ? "How to buy" : "Cómo comprar"}</h2>
            <Link href="/refunds" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary hover:underline">
              {EN ? "What if something goes wrong?" : "¿Qué pasa si algo sale mal?"} <LinkIcon size={15}><ArrowRight size={15} aria-hidden /></LinkIcon>
            </Link>
          </div>
          <Reveal as="ol" className="mt-5 grid gap-0 md:grid-cols-3 md:gap-8">
            {steps.map((s, i) => (
              <li key={s.title} className="relative flex gap-4 pb-7 last:pb-0 md:block md:pb-0">
                {/* La línea que une los pasos: vertical en celular, horizontal en computadora */}
                {i < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[21px] top-11 w-0.5 bg-line md:bottom-auto md:left-11 md:right-[-2rem] md:top-[21px] md:h-0.5 md:w-auto" />}
                <span className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-primary-soft text-lg font-extrabold text-primary" aria-hidden>{i + 1}</span>
                <div className="pt-0.5 md:pt-4">
                  <h3 className="text-base font-semibold text-ink md:text-lg">{s.title}</h3>
                  <p className="mt-1 max-w-[340px] text-sm leading-relaxed text-muted md:text-[15px]">{s.text}</p>
                </div>
              </li>
            ))}
          </Reveal>
        </section>
      </div>
    </div>
  );
}
