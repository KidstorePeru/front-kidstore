// Pasos con su dibujo para hacer algo en el celular (agregar la página a la pantalla de inicio).
import type { ReactNode } from "react";

export interface PhoneStep { icon: ReactNode; title: string; text: string }

export default function PhoneSteps({ steps }: { steps: PhoneStep[] }) {
  return (
    <ol className="space-y-5">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3.5">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">{s.icon}</span>
          <span className="min-w-0 flex-1">
            <strong className="block text-[15px] leading-snug text-ink">{i + 1}. {s.title}</strong>
            <span className="mt-0.5 block text-sm leading-relaxed text-muted">{s.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
