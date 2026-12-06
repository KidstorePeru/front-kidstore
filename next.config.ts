import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite acceder al dev server desde otros dispositivos de la red local
  // (móvil, otra PC) sin el warning de "Cross origin request".
  allowedDevOrigins: ["192.168.1.11", "192.168.1.*"],
  // Productos que cambiaron de monto o nombre (oct 2026): los enlaces viejos siguen funcionando.
  async redirects() {
    return [
      ["fortnite/pavos-1000", "fortnite/pavos-800"], ["fortnite/pavos-2800", "fortnite/pavos-2400"],
      ["fortnite/pavos-5000", "fortnite/pavos-4500"], ["fortnite/pavos-13500", "fortnite/pavos-12500"],
      ["pokemon-go/pokecoins-1200", "pokemon-go/pokecoins-1300"], ["pokemon-go/pokecoins-2500", "pokemon-go/pokecoins-2700"],
      ["pokemon-go/pokecoins-5200", "pokemon-go/pokecoins-5600"], ["pokemon-go/pokecoins-14500", "pokemon-go/pokecoins-15500"],
      ["pokemon-go/pase-go-deluxe-julio-plus", "pokemon-go/pase-go-deluxe-plus"],
    ].map(([from, to]) => ({ source: `/games/${from}`, destination: `/games/${to}`, permanent: true })).concat(
      // Pases retirados (oct 2026): llevan a la pestaña de pases.
      ["pase-sendero-leyendas", "pase-sendero-leyendas-plus"].map((slug) => ({
        source: `/games/pokemon-go/${slug}`, destination: "/games/pokemon-go?tab=pases", permanent: true,
      })),
      // Paquetes retirados (nov 2026): llevan a la página de paquetes.
      ["pack-dia-del-juicio", "pack-leyendas-de-anime", "operation-brite-starter-pack"].map((slug) => ({
        source: `/games/fortnite/${slug}`, destination: "/games/fortnite/paquetes", permanent: true,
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
    remotePatterns: [
      {
        protocol: "https",
        hostname: "placehold.co",
      },
      {
        protocol: "https",
        hostname: "**.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "**.githubusercontent.com",
      },
      {
        protocol: "https",
        hostname: "fortnite-api.com",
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