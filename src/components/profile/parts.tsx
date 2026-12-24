"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { Gamepad2 } from "lucide-react";
import { coverCrop } from "@/components/ui/GameCard";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey } from "@/config/visibility";
import { games } from "@/data";

/** Caja de una sección de la cuenta. */
export function Block({ title, desc, children, className = "" }: { title: string; desc?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel p-5 sm:p-6 ${className}`}>
      <h2 className="text-[17px] font-bold leading-snug text-ink">{title}</h2>
      {desc && <p className="mt-1 text-sm leading-relaxed text-muted">{desc}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Foto o inicial de la cuenta. */
export function Avatar({ username, src, size, className = "" }: { username: string; src?: string | null; size: number; className?: string }) {
  return (
    <span className={`flex flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary font-readex font-bold text-on-primary ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {src
        // eslint-disable-next-line @next/next/no-img-element -- foto local en base64 (data URL)
        ? <img src={src} alt="" className="h-full w-full object-cover" />
        : <span aria-hidden>{(username[0] ?? "?").toUpperCase()}</span>}
    </span>
  );
}

/** Imagen de un producto; sin foto (o si no carga), un mando. */
export function Thumb({ src, size }: { src?: string | null; size: number }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="stage relative flex flex-shrink-0 items-center justify-center overflow-hidden rounded-xl text-white/80" style={{ width: size, height: size }}>
      {src && !broken
        ? <Image src={src} alt="" fill sizes={`${size}px`} className="object-contain p-1" onError={() => setBroken(true)} />
        : <Gamepad2 size={size * 0.42} aria-hidden />}
    </span>
  );
}

/** Nada que mostrar todavía: portadas de juegos, qué va a haber aquí y por dónde empezar. */
export function Empty({ title, desc, as: Title = "h2", children }: { title: string; desc: string; as?: "h1" | "h2"; children?: ReactNode }) {
  const { isVisible } = useVisibility();
  const covers = games.filter((g) => isVisible(gameKey(g.slug))).slice(0, 3);
  return (
    <div className="panel px-5 py-12 text-center sm:py-16">
      <div className="mb-7 flex justify-center" aria-hidden>
        {covers.map((g, i) => (
          <span key={g.slug} className="relative -mx-2.5 h-28 w-[84px] overflow-hidden rounded-xl border-2 border-card shadow-float"
            style={{ rotate: `${(i - 1) * 9}deg`, translate: `0 ${i === 1 ? -6 : 4}px`, zIndex: i === 1 ? 1 : 0 }}>
            <Image src={g.image} alt="" fill sizes="84px" className={`object-cover ${coverCrop(g)}`} />
          </span>
        ))}
      </div>
      <Title className="text-xl font-bold text-ink">{title}</Title>
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{desc}</p>
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

/** «Guardado» que se va solo. */
export function useFlash(ms = 4000): [boolean, (on?: boolean) => void] {
  const [on, setOn] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const flash = useCallback((show = true) => {
    window.clearTimeout(timer.current);
    setOn(show);
    if (show) timer.current = window.setTimeout(() => setOn(false), ms);
  }, [ms]);
  return [on, flash];
}
