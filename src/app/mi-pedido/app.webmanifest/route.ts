// Manifiesto propio de «Mi pedido». A propósito NO lleva `start_url`: así, al agregar la página a la pantalla de inicio
// (en iPhone es la única forma de recibir avisos), el icono abre ESE pedido y no la portada.
export const dynamic = "force-static";

export function GET() {
  return Response.json({
    name: "Mi pedido — KidStore",
    short_name: "KidStore",
    lang: "es-PE",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/brand/app-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, { headers: { "Content-Type": "application/manifest+json" } });
}
