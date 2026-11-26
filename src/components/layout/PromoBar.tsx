"use client";
// Franja superior mientras hay una oferta por fechas (Black Friday…), con cuenta regresiva.
// Aparece y desaparece sola según src/data/promos.ts; nunca en el panel de administración.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNow, usePromo } from "@/hooks/usePromo";
import { usePreferences } from "@/context/PreferencesContext";
import { formatRemaining } from "@/data/promos";

export default function PromoBar() {
  const promo = usePromo();
  const { lang } = usePreferences();
  const pathname = usePathname();
  const now = useNow(!!promo);

  if (!promo || pathname?.startsWith("/admin")) return null;
  const games = Object.keys(promo.prices) as (keyof typeof promo.prices)[];
  const names: Record<string, string> = { fortnite: "Fortnite", "wild-rift": "Wild Rift" };

  return (
    <div data-theme="dark" className="w-full text-center text-[12px] sm:text-[13px] font-semibold px-4 py-2"
      style={{ background: "linear-gradient(90deg,#0B0B10,#1C1608 50%,#0B0B10)", color: "#F5F5F5", borderBottom: "1px solid rgba(252,211,77,0.35)" }}>
      <span className="font-black tracking-wider" style={{ color: "#FCD34D" }}>{promo.title[lang].toUpperCase()}</span>
      <span className="mx-2 opacity-50">·</span>
      <span>{lang === "EN" ? "Deals on" : "Ofertas en"} </span>
      {games.map((g, i) => (
        <span key={g}>
          {i > 0 && (lang === "EN" ? " and " : " y ")}
          <Link href={`/games/${g}`} className="underline underline-offset-2 hover:opacity-80" style={{ color: "#FCD34D" }}>{names[g] ?? g}</Link>
        </span>
      ))}
      <span className="mx-2 opacity-50">·</span>
      <span className="whitespace-nowrap">
        {lang === "EN" ? "Ends in" : "Termina en"} <span suppressHydrationWarning className="tabular-nums">{formatRemaining(promo.end - now)}</span>
      </span>
    </div>
  );
}
