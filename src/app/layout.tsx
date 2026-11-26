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
import PromoBar from "@/components/layout/PromoBar";

// Versión de las hojas de temporada (public/seasons/*.css) según su contenido, para que el
// navegador no use una copia vieja tras publicar cambios.
const SEASON_CSS_VERSION = (() => {
  try {
    return createHash("sha1").update(readFileSync(join(process.cwd(), "public", "seasons", "halloween.css"))).digest("hex").slice(0, 10);
  } catch {
    return "1";
  }
})();

export const metadata: Metadata = {
  metadataBase: new URL("https://www.kidstoreperu.com"),
  title: "KidStore — Recarga tus juegos favoritos al mejor precio",
  description:
    "Recarga V-Bucks, Robux, Cristales Génesis, Wild Cores y más al mejor precio de Perú. " +
    "Entrega instantánea y pago 100% seguro con Yape, Plin, BCP, PayPal y Binance.",
  keywords: [
    "recarga juegos", "V-Bucks", "Robux", "Cristales Génesis", "Wild Rift",
    "Fortnite Perú", "recargas gaming", "KidStore", "gift cards Perú",
  ],
  applicationName: "KidStore",
  openGraph: {
    type: "website",
    locale: "es_PE",
    siteName: "KidStore",
    title: "KidStore — Recarga tus juegos favoritos al mejor precio",
    description:
      "Recargas de juegos con entrega instantánea y pago seguro. V-Bucks, Robux, Cristales Génesis y más.",
    url: "https://www.kidstoreperu.com",
  },
  twitter: {
    card: "summary_large_image",
    title: "KidStore — Recarga tus juegos favoritos",
    description:
      "Recargas de juegos con entrega instantánea y pago seguro en Perú.",
  },
  robots: { index: true, follow: true },
};

// Color de la barra del navegador en móviles (fondos del kit de marca).
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7FB" },
    { media: "(prefers-color-scheme: dark)", color: "#10121C" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" data-theme="light" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Temporada (Halloween…) decidida antes de pintar; ver src/seasons/bootScript.ts */}
        <script dangerouslySetInnerHTML={{ __html: seasonBootScript(SEASON_CSS_VERSION) }} />
      </head>
      <body>
        <SeasonProvider cssVersion={SEASON_CSS_VERSION}>
        <PreferencesProvider>
          <VisibilityProvider>
            <AuthProvider>
              <WishlistProvider>
                <CartProvider>
                  <AuthModalProvider><PromoBar />{children}</AuthModalProvider>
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
