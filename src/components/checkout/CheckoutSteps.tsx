"use client";

import { Check } from "lucide-react";
import { usePreferences } from "@/context/PreferencesContext";

/** Los tres pasos de la compra. `now`: en cuál está (4 = todo hecho). */
export default function CheckoutSteps({ now, proof, className = "" }: { now: 1 | 2 | 3 | 4; proof: boolean; className?: string }) {
  const { lang } = usePreferences();
  const EN = lang === "EN";
  const steps = EN
    ? ["Your details", "Pay", proof ? "Upload your screenshot" : "Send your receipt"]
    : ["Tus datos", "Paga", proof ? "Sube tu captura" : "Envía tu comprobante"];
  return (
    <ol className={`grid grid-cols-3 ${className}`}>
      {steps.map((label, i) => {
        const n = i + 1, done = n < now, current = n === now;
        return (
          <li key={label} aria-current={current ? "step" : undefined} className="relative flex flex-col items-center gap-1.5 text-center">
            {i > 0 && <span aria-hidden className={`absolute right-1/2 top-[13px] mr-[18px] h-0.5 w-[calc(100%-36px)] rounded-full ${n <= now ? "bg-primary" : "bg-line"}`} />}
            <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-[13px] font-bold ${
              done || current ? "border-primary bg-primary text-on-primary" : "border-line-strong bg-card text-muted"}`}>
              {done ? <Check size={15} strokeWidth={3} aria-hidden /> : n}
            </span>
            <span className={`text-[13px] leading-tight ${current ? "font-bold text-ink" : "font-medium text-muted"}`}>
              {label}{done && <span className="sr-only">{EN ? " (done)" : " (listo)"}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
