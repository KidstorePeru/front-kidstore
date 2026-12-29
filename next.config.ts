import type { NextConfig } from "next";

const DEV = process.env.NODE_ENV !== "production";

// Servidor de la tienda. Sin NEXT_PUBLIC_API_URL no se sabe cuál es: se permite cualquier https para no romper la web.
const API = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_API_URL ?? "").origin; } catch { return "https:"; }
})();

// Política de contenido (CSP, dic 2026): de dónde puede cargar cosas la web y a dónde puede mandar datos. Si algún día se
// colara código ajeno, no podría enviar a otro sitio la sesión de un cliente ni un chat. Lo que se bloquea queda en los
// registros ([csp] …, ruta /api/csp-report). Para usar un sitio externo NUEVO en el navegador hay que añadirlo aquí.
// 'unsafe-inline': las páginas son estáticas y Next y los scripts de tema y temporada van dentro del HTML.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ""}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", // Google: la letra de Halloween (public/seasons)
  "font-src 'self' https://fonts.gstatic.com data:",
  // fortnite-api: tienda diaria · unrealengine: fondos de sus secciones · rbxcdn: foto de la cuenta de Roblox al comprar.
  `img-src 'self' data: blob: ${API} https://fortnite-api.com https://*.fortnite-api.com https://cdn2.unrealengine.com https://tr.rbxcdn.com`,
  `connect-src 'self' ${API}${DEV ? " ws: wss:" : ""}`,
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "report-uri /api/csp-report",
  "report-to csp",
].join("; ");

// Cabeceras de seguridad para todas las páginas (dic 2026): sin incrustar la web en otros sitios
// (clickjacking), HTTPS obligatorio, sin adivinar tipos de archivo y sin mandar la URL completa a
// otros sitios. /mi-pedido lleva en la URL el código del pedido: ahí no se manda a nadie.
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: CSP },
  { key: "Reporting-Endpoints", value: 'csp="/api/csp-report"' },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Otra web que abra la nuestra no puede tocar su ventana; WhatsApp y la web automática se siguen abriendo desde aquí.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), hid=(), midi=(), display-capture=()" },
];

const YEAR = "public, max-age=31536000, immutable";
const IMAGES = "/:all*(.png|.jpg|.jpeg|.webp|.avif|.gif|.svg)";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // src/proxy.ts solo mira páginas del panel, que no reciben nada. Next guarda en memoria lo que se le mande a esas
  // direcciones (10 MB por petición si no se dice otra cosa), aunque quien llama no haya entrado: unas decenas a la vez
  // llenaban la memoria y tumbaban la web. Las rutas /api no pasan por ahí: sus capturas no cambian.
  experimental: { proxyClientMaxBodySize: "16kb" },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Solo cuando la visita llega por https (Railway): en una prueba local por http rompería la página.
      ...(DEV ? [] : [{
        source: "/:path*",
        has: [{ type: "header" as const, key: "x-forwarded-proto", value: "https" }],
        headers: [{ key: "Content-Security-Policy", value: `${CSP}; upgrade-insecure-requests` }],
      }]),
      // La página es estática y Next la mandaría como guardable un año; una cabecera puesta aquí manda sobre la suya.
      { source: "/mi-pedido", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      { source: "/api/:path*", headers: [{ key: "Cross-Origin-Resource-Policy", value: "same-origin" }] },
      // Nada del panel se guarda en el navegador ni por el camino, tampoco los errores («no autorizado», «no existe»).
      { source: "/api/:panel(admin-.*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // Fotos de public/ pedidas directamente: un día sin volver a preguntar, y una semana usando la guardada mientras
      // se comprueba si cambió. Las letras y la hoja de temporada (lleva ?v= según su contenido), un año.
      { source: IMAGES, headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
      { source: "/fonts/:path*", headers: [{ key: "Cache-Control", value: YEAR }] },
      { source: "/seasons/:path*", has: [{ type: "query", key: "v" }], headers: [{ key: "Cache-Control", value: YEAR }] },
      // El navegador debe ver al momento una versión nueva de los avisos.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
  // Permite acceder al dev server desde otros dispositivos de la red local
  // (móvil, otra PC) sin el warning de "Cross origin request".
  allowedDevOrigins: ["192.168.1.11", "192.168.1.*"],
  // Productos que cambiaron de monto o nombre (oct 2026): los enlaces viejos siguen funcionando.
  async redirects() {
    return [
      ["fortnite/pavos-1000", "fortnite/pavos-800"], ["fortnite/pavos-2800", "fortnite/pavos-2400"],
      ["fortnite/club-turquia", "fortnite/club-global"], ["fortnite/pavos-5000", "fortnite/pavos-4500"], ["fortnite/pavos-13500", "fortnite/pavos-12500"],
      ["pokemon-go/pokecoins-1200", "pokemon-go/pokecoins-1300"], ["pokemon-go/pokecoins-2500", "pokemon-go/pokecoins-2700"],
      ["pokemon-go/pokecoins-5200", "pokemon-go/pokecoins-5600"], ["pokemon-go/pokecoins-14500", "pokemon-go/pokecoins-15500"],
      ["pokemon-go/pase-go-deluxe-julio-plus", "pokemon-go/pase-go-deluxe-plus"],
    ].map(([from, to]) => ({ source: `/games/${from}`, destination: `/games/${to}`, permanent: true })).concat(
      // Pases retirados (oct 2026): llevan a la pestaña de pases.
      ["pase-sendero-leyendas", "pase-sendero-leyendas-plus"].map((slug) => ({
        source: `/games/pokemon-go/${slug}`, destination: "/games/pokemon-go?tab=pases", permanent: true,
      })),
      // Paquetes retirados (desde nov 2026): llevan a la página de paquetes.
      ["pack-dia-del-juicio", "pack-leyendas-de-anime", "operation-brite-starter-pack", "mainframe-break-pack"].map((slug) => ({
        source: `/games/fortnite/${slug}`, destination: "/games/fortnite/paquetes", permanent: true,
      })),
      // Pases de Fortnite retirados (dic 2026): llevan a la página de pases.
      ["pase-og", "pase-musical"].map((slug) => ({
        source: `/games/fortnite/${slug}`, destination: "/games/fortnite/pases", permanent: true,
      })),
    ).concat([
      // Las pestañas de pavos, paquetes y pases ahora son páginas propias (dic 2026).
      ...["pavos", "paquetes", "pases"].map((tab) => (
        { source: "/games/fortnite", destination: `/games/fortnite/${tab}`, permanent: false,
          has: [{ type: "query", key: "tab", value: tab }] } as { source: string; destination: string; permanent: boolean })),
      // Wild Rift (dic 2026): la pestaña de paquetes es una página propia.
      { source: "/games/wild-rift", destination: "/games/wild-rift/paquetes", permanent: false,
        has: [{ type: "query", key: "tab", value: "bundles" }] } as { source: string; destination: string; permanent: boolean },
      // Pokémon GO (dic 2026): pases y entradas son páginas propias.
      ...["pases", "entradas"].map((tab) => (
        { source: "/games/pokemon-go", destination: `/games/pokemon-go/${tab}`, permanent: false,
          has: [{ type: "query", key: "tab", value: tab }] } as { source: string; destination: string; permanent: boolean })),
      // Resto de juegos con la plantilla de compra (dic 2026): cada pestaña es una página propia.
      ...([
        ["genshin-impact", "bendicion"], ["honkai-star-rail", "pases"], ["zenless-zone-zero", "pases"],
        ["wuthering-waves", "pases"], ["roblox", "plus"], ["roblox", "grupo"], ["discord", "mejoras"],
      ] as const).map(([game, tab]) => (
        { source: `/games/${game}`, destination: `/games/${game}/${tab}`, permanent: false,
          has: [{ type: "query", key: "tab", value: tab }] } as { source: string; destination: string; permanent: boolean })),
    ]);
  },
  images: {
    // 90: dibujos de productos (con 75 se notan los bordes dentados en las tarjetas); 75: todo lo demás.
    qualities: [75, 90],
    // Las fotos ya reducidas se guardan 7 días (eran 4 h): menos trabajo y menos espera para el primer cliente. Si
    // cambias una foto, ponle otro nombre: con el mismo, quien ya la vio seguiría viendo la antigua hasta una semana.
    minimumCacheTTL: 7 * 24 * 60 * 60,
    // Solo imágenes de la tienda de Fortnite (el optimizador no procesa imágenes de otros sitios).
    remotePatterns: [
      {
        protocol: "https",
        hostname: "fortnite-api.com",
        pathname: "/images/**",
      },
      {
        // Portadas de las pistas de improvisación (cdn.fortnite-api.com) que llegan al carrito/checkout.
        protocol: "https",
        hostname: "**.fortnite-api.com",
      },
    ],
  },
};

export default nextConfig;
