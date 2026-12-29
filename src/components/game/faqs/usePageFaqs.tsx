"use client";
// Las preguntas propias de la página, listas para «¿Cómo funciona?»: en su idioma y sin las que nombran algo que el panel oculta.
import type { ReactNode } from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { useVisibility } from "@/context/VisibilityContext";
import type { L2, PageFaq } from "./types";

export function usePageFaqs(game: string, faqs: PageFaq[]): { q: string; a: ReactNode }[] {
  const EN = usePreferences().lang === "EN";
  const { isVisible } = useVisibility();
  // «S/ 29.90» y «10 %» no se parten entre dos líneas.
  const T = (t: L2) => (EN ? t[1] : t[0]).replace(/S\/ (?=\d)/g, "S/\u00a0").replace(/(\d) %/g, "$1\u00a0%");
  const shown = (o: { needs?: string[] }) => (o.needs ?? []).every((key) => isVisible(`${game}:${key}`));
  return faqs.filter(shown).map((f) => ({
    q: T(f.q),
    a: f.table ? (
      <>
        <p>{T(f.a)}</p>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line-soft">
          <table className="w-full text-left text-[13px] leading-snug sm:text-sm">
            <thead className="bg-sunken text-ink">
              <tr>{f.table.head.map((h, i) => <th key={i} scope="col" className="px-3 py-2 font-semibold">{T(h)}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {f.table.rows.filter(shown).map((r) => (
                <tr key={r.cells[0][0]}>
                  {r.cells.map((c, i) => i
                    ? <td key={i} className="px-3 py-2 align-top">{T(c)}</td>
                    : <th key={i} scope="row" className="px-3 py-2 align-top font-semibold text-ink">{T(c)}</th>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    ) : T(f.a),
  }));
}
