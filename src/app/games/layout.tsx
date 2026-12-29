"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { games } from "@/data";
import { useVisibility } from "@/context/VisibilityContext";
import { gameKey } from "@/config/visibility";

/**
 * Guarda de acceso directo por URL: si un juego está oculto desde el panel
 * `/admin`, cualquier ruta `/games/<slug>` o `/games/<slug>/<producto>`
 * redirige a `/games`. Las tarjetas ya se filtran en cada listado; esto cubre
 * el caso de entrar con el enlace directo.
 * Un juego apagado en el código (TikTok) espera a que responda el panel: si ahí está encendido, no se saca a nadie.
 */
export default function GamesLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const { isVisible, overrides, ready } = useVisibility();

  useEffect(() => {
    const match = pathname?.match(/^\/games\/([^/]+)/);
    const slug  = match?.[1];
    if (!slug) return;
    if (!games.some(g => g.slug === slug)) return; // no es un juego conocido
    const key = gameKey(slug);
    if (!isVisible(key) && (ready || overrides[key] === false)) {
      router.replace("/games");
    }
  }, [pathname, isVisible, overrides, ready, router]);

  return <>{children}</>;
}
