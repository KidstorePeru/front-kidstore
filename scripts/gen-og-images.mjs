// Imagen para compartir de cada juego (public/og/<juego>.jpg, 1200 × 630): la que se ve al mandar el enlace por WhatsApp o
// Facebook. Portada del juego + su nombre + «Paga en soles». Al agregar un juego o cambiar su portada:
//   node scripts/gen-og-images.mjs [juego]
// Las letras de scripts/fonts son las mismas de public/fonts en .ttf (el generador no lee .woff2).
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";
import { loadPage } from "../tests/paginas.mjs";

const { games } = await loadPage("data/index.ts");
const only = process.argv[2];
const W = 1200, H = 630;
const font = (name) => readFileSync(new URL(`./fonts/${name}.ttf`, import.meta.url));
const fonts = [{ name: "Readex", data: font("ReadexPro-Bold"), weight: 700 }, { name: "Manrope", data: font("Manrope-SemiBold"), weight: 600 }];
// Portadas apaisadas o con el nombre pegado a un borde: qué parte se ve.
const position = (g) => (g.logoAt === "top" ? "top" : g.logoAt === "bottom" ? "bottom" : "centre");

const COVER = { w: 420, h: 534, x: 48, y: 48 };
const rounded = (w, h, r) => Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" ry="${r}"/></svg>`);

async function text(name) {
  const size = name.length > 16 ? 72 : name.length > 11 ? 80 : 92;
  const box = h("div", { style: { width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", color: "#FFFFFF", fontFamily: "Readex" } },
    h("div", { style: { fontSize: size, lineHeight: 1.12 } }, name),
    h("div", { style: { marginTop: 34, padding: "14px 34px 18px", borderRadius: 999, background: "#FFFFFF", color: "#4B2FA8", fontSize: 46 } }, "Paga en soles"),
    h("div", { style: { marginTop: 26, fontSize: 30, fontFamily: "Manrope", color: "#E4DDF7" } }, "Yape · Plin · Transferencia"));
  return Buffer.from(await new ImageResponse(box, { width: 640, height: 470, fonts }).arrayBuffer());
}

const logo = await sharp("public/brand/kidstore-imagotipo.png").resize({ height: 62 }).modulate({ lightness: 24 }).toBuffer(); // más claro: el fondo es oscuro
for (const g of games.filter((x) => !only || x.slug === only)) {
  const art = `public${g.image}`;
  const cover = await sharp(art).resize(COVER.w, COVER.h, { fit: "cover", position: position(g) })
    .composite([{ input: rounded(COVER.w, COVER.h, 32), blend: "dest-in" }]).png().toBuffer();
  const shade = Buffer.from(`<svg width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#140F22" fill-opacity="0.72"/></svg>`);
  // Dos pasadas: sharp compone después de ampliar, así que el fondo se prepara aparte.
  const back = await sharp(art).resize(W, H, { fit: "cover" }).blur(38).modulate({ saturation: 1.4 }).toBuffer();
  const out = await sharp(back).composite([
    { input: shade }, { input: cover, left: COVER.x, top: COVER.y },
    { input: await text(g.name), left: 520, top: 34 },
    { input: logo, left: 520, top: H - 48 - 62 },
  ]).jpeg({ quality: 84, mozjpeg: true }).toFile(`public/og/${g.slug}.jpg`);
  console.log(g.slug, Math.round(out.size / 1024) + " KB");
}
