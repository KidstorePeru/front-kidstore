import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // El panel y las rutas internas. Las páginas privadas (/mi-pedido, /checkout, /profile, /login…) no van aquí: llevan
      // «noindex», y Google solo lo respeta si puede leerlas.
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
