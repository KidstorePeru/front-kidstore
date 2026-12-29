// Datos de la recarga de cada producto (ID, usuario, plataforma…): los mismos en el carrito, el resumen, el pedido por
// WhatsApp y lo que se guarda en el servidor.
import type { CartItem } from "@/context/CartContext";
import { gameNameOf } from "@/lib/cartVisibility";
import { giftPlatformLabel } from "@/lib/giftCheck";
import { PLATFORM_LABELS, platformLabel } from "@/lib/signIn";
import { directModes, fnRegion, idNameOf, productGroup, usesZone } from "@/lib/paymentProof";
import { TIKTOK_TERMS, tiktokCoins, tiktokUser } from "@/lib/tiktok";

export { PLATFORM_LABELS, platformLabel };
const SERVER_EN: Record<string, string> = { "América": "America", "Europa": "Europe", "Asia": "Asia", "SEA": "SEA", "TW/HK/MO": "TW/HK/MO" };
export const serverLabel = (v: string, EN: boolean) => (EN && SERVER_EN[v]) || v;

const REGION_EN: Record<string, string> = {
  "Turquía": "Turkey", "Ucrania": "Ukraine", "Global": "Global", "América": "America", "Latinoamérica": "Latin America", "LAN / LAS": "LAN / LAS", "Perú": "Peru",
};
/** Región del producto; en pavos y paquetes de Fortnite manda la que eligió (decide a qué cuenta le sirve). */
export function regionLabel(item: Pick<CartItem, "slug" | "region">, EN: boolean): string {
  const fn = fnRegion(item.slug);
  const region = fn === "ua" ? "Ucrania" : fn === "global" ? "Global" : item.region;
  return EN ? REGION_EN[region] ?? region : region;
}

/** Regalo de la tienda diaria de Fortnite (se entrega al usuario de Epic). */
export const isShopGift = (item: Pick<CartItem, "tabLabel">) => item.tabLabel === "Tienda";
/** Marvel Rivals guarda su UID en `user`. */
const isMarvel = (item: Pick<CartItem, "tabLabel">) => item.tabLabel === "Lattices";

export interface Detail { label: string; value: string }
export function itemDetails(item: CartItem, EN: boolean): Detail[] {
  const od = item.orderData;
  if (!od) return [];
  const out: Detail[] = [];
  if (od.gameName) out.push({ label: EN ? "User" : "Usuario", value: od.gameName });
  if (od.user) out.push({
    label: isShopGift(item) ? (EN ? `${giftPlatformLabel(od.platform)} user` : `Usuario de ${giftPlatformLabel(od.platform)}`) : isMarvel(item) ? "UID" : EN ? "Account" : "Cuenta",
    value: od.user,
  });
  if (od.uid)      out.push({ label: "ID", value: od.uid });
  if (od.server)   out.push({ label: usesZone(item.slug) ? "Zone ID" : EN ? "Server" : "Servidor", value: serverLabel(od.server, EN) });
  if (od.platform && !isShopGift(item)) out.push({ label: EN ? "You sign in with" : "Inicias sesión con", value: platformLabel(od.platform, EN) });
  if (od.months)   out.push({ label: EN ? "Duration" : "Duración", value: `${od.months} ${od.months === 1 ? (EN ? "month" : "mes") : (EN ? "months" : "meses")}` });
  if (od.link)     out.push({ label: item.slug.startsWith("gamepass-") ? "Gamepass" : "Discord", value: od.link });
  return out;
}
export const hasDetails = (item: CartItem) => !!item.orderData && Object.values(item.orderData).some(Boolean);

/** Dato sin el que no se puede entregar y que esta línea no trae: un carrito guardado a medias. Su página siempre lo pide,
 *  así que solo se revisa que haya alguno. "" = todo bien. */
export function missingData(item: CartItem, EN: boolean): string {
  const od = item.orderData, [mode] = directModes([item.slug]);
  // Sin haber aceptado el aviso de hoy, el servidor no lo recibe: se vuelve a leer y aceptar en su página.
  if (tiktokCoins(item.slug)) return !tiktokUser(od?.gameName) ? (EN ? "your TikTok username" : "tu usuario de TikTok")
    : od?.terms !== TIKTOK_TERMS ? (EN ? "your acceptance of its conditions" : "que aceptes sus condiciones") : "";
  const gift = isShopGift(item) || ["pases", "fntienda"].includes(productGroup(item.slug) ?? "");
  if (!(gift || (mode && mode !== "key"))) return "";
  if (!(od?.uid || od?.user || od?.gameName || od?.link)) {
    if (gift) return EN ? "your Epic Games username" : "tu usuario de Epic Games";
    if (mode === "uid") return EN ? "your player ID" : `tu ${idNameOf(item.slug)}`;
    if (mode === "server") return EN ? "your server's invite link" : "el enlace de tu servidor";
    return mode === "pass" ? (EN ? "your Gamepass link" : "el enlace de tu Gamepass") : EN ? "your Roblox username" : "tu usuario de Roblox";
  }
  return usesZone(item.slug) && !od?.server ? (EN ? "your Zone ID" : "tu Zone ID") : "";
}

/** «Genshin Impact · UID 700123456 · Servidor América»: para el resumen plegado. */
export const detailsLine = (item: CartItem, EN: boolean) =>
  [gameNameOf(item), ...itemDetails(item, EN).map((d) => `${d.label} ${d.value}`)].filter(Boolean).join(" · ");
