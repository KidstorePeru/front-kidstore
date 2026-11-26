"use client";
// Franja superior mientras hay una oferta por fechas (Black Friday…), con cuenta regresiva.
// Aparece y desaparece sola según src/data/promos.ts; nunca en el panel de administración.
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { usePromo } from "@/hooks/usePromo";
import { usePreferences } from "@/context/PreferencesContext";

function remaining(ms: number) {
  const m = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), min = m % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return d > 0 ? `${d}d ${pad(h)}h ${pad(min)}m` : `${pad(h)}h ${pad(min)}m`;
}

export default function PromoBar() {
  const promo = usePromo();
  const { lang } = usePreferences();
  const pathname = usePathname();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!promo) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0); // la oferta pudo empezar con la página ya abierta
    const timer = setInterval(tick, 20_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [promo]);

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
        {lang === "EN" ? "Ends in" : "Termina en"} <span suppressHydrationWarning className="tabular-nums">{remaining(promo.end - now)}</span>
      </span>
    </div>
  );
}
