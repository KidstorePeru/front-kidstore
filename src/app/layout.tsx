import type { Metadata, Viewport } from "next";
import "./globals.css";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PreferencesProvider } from "@/context/PreferencesContext";
import { VisibilityProvider } from "@/context/VisibilityContext";
import { AuthProvider } from "@/context/AuthContext";
import { WishlistProvider } from "@/context/WishlistContext";
import { CartProvider } from "@/context/CartContext";
import { AuthModalProvider } from "@/components/auth/AuthModal";
import { SeasonProvider } from "@/seasons/SeasonContext";
import { seasonBootScript } from "@/seasons/bootScript";
import { themeBootScript } from "@/lib/themeBoot";
import { breakBootScript, nextBreak } from "@/lib/breakBoot";
import BreakBar from "@/components/layout/BreakBar";
import { CONTACT_EMAIL, SITE_URL, SOCIAL } from "@/config/site";

// Versión de las hojas de temporada (public/seasons/*.css) según su contenido, para que el
// navegador no use una copia vieja tras publicar cambios.
const SEASON_CSS_VERSION = (() => {
  try {
    return createHash("sha1").update(readFileSync(join(process.cwd(), "public", "seasons", "halloween.css"))).digest("hex").slice(0, 10);
  } catch {
    return "1";
  }
})();

// Descanso anunciado: cuando ya pasó, ni el script ni el anuncio van en la página.
const BREAK = nextBreak();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "KidStore — Recarga tus juegos favoritos al mejor precio",
  description:
    "Recarga V-Bucks, Robux, Cristales de Génesis, Wild Cores y más al mejor precio de Perú. " +
    "Entrega rápida y pago 100% seguro con Yape, Plin, BCP, PayPal y Binance.",
  keywords: [
    "recarga juegos", "V-Bucks", "Robux", "Cristales de Génesis", "Wild Rift",
    "Fortnite Perú", "recargas gaming", "KidStore",
  ],
  applicationName: "KidStore",
  // Sin título, descripción ni url: cada página pone los suyos (lib/seo.ts → pageMetadata) y, si
  // no, Next usa su `title`/`description`. Antes todas las páginas compartían los de la portada.
  openGraph: {
    type: "website",
    locale: "es_PE",
    siteName: "KidStore",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

// Datos estructurados de la tienda (solo lo que se ve en la web; sin calificaciones).
const SITE_JSON_LD = JSON.stringify([
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "KidStore",
    url: SITE_URL,
    logo: `${SITE_URL}/brand/kidstore-imagotipo.png`,
    email: CONTACT_EMAIL,
    sameAs: Object.values(SOCIAL),
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "KidStore",
    url: SITE_URL,
    inLanguage: "es-PE",
  },
]).replace(/</g, "\\u003c");

// Color de la barra del navegador en móviles: el del tema elegido (lo ajusta lib/themeBoot.ts). Con el teclado abierto
// la página se encoge en vez de quedar tapada (chat y compra).
export const viewport: Viewport = { themeColor: "#F6F7FB", interactiveWidget: "resizes-content" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Tema e idioma guardados, antes de pintar (sin parpadeo); ver src/lib/themeBoot.ts */}
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {BREAK && <script dangerouslySetInnerHTML={{ __html: breakBootScript(BREAK) }} />}
        {/* Solo la letra del texto: pedir más antes que el CSS retrasa lo primero que se ve (medido el 24 dic 2026). */}
        <link rel="preload" href="/fonts/Manrope-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {/* Temporada (Halloween…) decidida antes de pintar; ver src/seasons/bootScript.ts */}
        <script dangerouslySetInnerHTML={{ __html: seasonBootScript(SEASON_CSS_VERSION) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: SITE_JSON_LD }} />
      </head>
      <body>
        <SeasonProvider cssVersion={SEASON_CSS_VERSION}>
        <PreferencesProvider>
          <VisibilityProvider>
            <AuthProvider>
              <WishlistProvider>
                <CartProvider>
                  <AuthModalProvider>{BREAK && <BreakBar />}{children}</AuthModalProvider>
                </CartProvider>
              </WishlistProvider>
            </AuthProvider>
          </VisibilityProvider>
        </PreferencesProvider>
        </SeasonProvider>
      </body>
    </html>
  );
}
