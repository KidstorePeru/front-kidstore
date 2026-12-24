"use client";

import { Moon, Sun, SunMoon } from "lucide-react";
import { useTheme, type ThemePref } from "@/lib/theme";

const OPTIONS: { value: ThemePref; es: string; en: string; Icon: typeof Sun }[] = [
  { value: "light", es: "Claro",      en: "Light", Icon: Sun },
  { value: "dark",  es: "Oscuro",     en: "Dark",  Icon: Moon },
  { value: "auto",  es: "Automático", en: "Auto",  Icon: SunMoon },
];

/** Botón de un toque: pasa de claro a oscuro y al revés. */
export function ThemeButton({ EN = false, className = "btn btn-secondary btn-icon" }: { EN?: boolean; className?: string }) {
  const { theme, setPref } = useTheme();
  const dark = theme === "dark";
  const label = dark ? (EN ? "Switch to light mode" : "Cambiar a modo claro") : (EN ? "Switch to dark mode" : "Cambiar a modo oscuro");
  return (
    <button type="button" onClick={() => setPref(dark ? "light" : "dark")} aria-label={label} title={label} className={className}>
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}

/** Selector Claro / Oscuro / Automático (el del aparato). */
export function ThemeSelect({ EN = false, className = "" }: { EN?: boolean; className?: string }) {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label={EN ? "Theme" : "Tema"} className={`flex gap-1 rounded-xl bg-sunken p-1 ${className}`}>
      {OPTIONS.map(({ value, es, en, Icon }) => {
        const on = pref === value;
        return (
          <button key={value} type="button" role="radio" aria-checked={on} onClick={() => setPref(value)}
            className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] lg:min-h-9 lg:text-xs font-bold transition-colors ${on ? "bg-card text-primary shadow-soft" : "text-muted hover:text-ink"}`}>
            <Icon size={15} aria-hidden /> {EN ? en : es}
          </button>
        );
      })}
    </div>
  );
}
