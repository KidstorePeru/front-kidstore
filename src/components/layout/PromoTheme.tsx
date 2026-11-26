"use client";
// Mantiene el diseño de la oferta (Black Friday…) al navegar sin recargar y cuando la oferta
// empieza o termina con la página abierta. El primer pintado lo hace promoBootScript().
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { currentPromo, usePromo } from "@/hooks/usePromo";
import { promoAppliesTo } from "@/data/promos";
import { PROMO_ATTR, PROMO_LINK_ID, promoCssHref } from "@/data/promoBoot";

export default function PromoTheme({ versions }: { versions: Record<string, string> }) {
  const pathname = usePathname() ?? "";
  const promoId = usePromo()?.id ?? null; // solo para volver a comprobar al cambiar la oferta

  useEffect(() => {
    // Se decide aquí con la hora actual (no con el valor del hook, que durante la hidratación
    // aún es "sin oferta") para no quitar el diseño que ya puso el script de arranque.
    const promo = currentPromo();
    const theme = promo?.theme && promoAppliesTo(promo, pathname) ? promo.theme : null;
    const html = document.documentElement;
    let link = document.getElementById(PROMO_LINK_ID) as HTMLLinkElement | null;
    if (!theme) {
      html.removeAttribute(PROMO_ATTR);
      link?.remove();
      return;
    }
    const href = promoCssHref(theme, versions[theme] ?? "1");
    if (!link) {
      link = document.createElement("link");
      link.id = PROMO_LINK_ID;
      link.rel = "stylesheet";
      document.head.appendChild(link);
    }
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    html.setAttribute(PROMO_ATTR, theme);
  }, [pathname, promoId, versions]);

  return null;
}
