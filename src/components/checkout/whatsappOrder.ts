// Mensaje de WhatsApp con el pedido completo (solo cuando el comprobante no se sube en la web).
import type { Paying } from "@/lib/checkoutDraft";
import { gameNameOf } from "@/lib/cartVisibility";
import { fnRegion, usesZone } from "@/lib/paymentProof";
import { tiktokCoins } from "@/lib/tiktok";
import { isShopGift, platformLabel, serverLabel } from "./itemDetails";
import { methodLabel, money, paysInUsd, type PaymentId } from "./payment";
import { amountText } from "@/lib/money";

export function whatsappOrderText(paying: Paying, EN: boolean): string {
  const { items, contact } = paying;
  const method = paying.method as PaymentId;
  const two = (n: number) => String(n).padStart(2, "0");
  const now = new Date();
  const fecha = `${two(now.getDate())}/${two(now.getMonth() + 1)}/${now.getFullYear()}, ${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;

  const L = EN ? {
    title: "NEW ORDER - KIDSTORE", order: "Order No.", client: "Customer", email: "Email",
    phone: "Phone", products: "Products", epic: "Epic Games username", account: "Account",
    ign: "In-game name", platform: "Platform", duration: "Duration", server: "Server",
    month: "month", months: "months", method: "Payment method", total: "Total", date: "Date",
  } : {
    title: "NUEVO PEDIDO - KIDSTORE", order: "Pedido N\u00B0", client: "Cliente", email: "Email",
    phone: "Tel\u00E9fono", products: "Productos", epic: "Usuario Epic Games", account: "Cuenta",
    ign: "Nombre en el juego", platform: "Plataforma", duration: "Duraci\u00F3n", server: "Servidor",
    month: "mes", months: "meses", method: "M\u00E9todo de pago", total: "Total", date: "Fecha",
  };

  const productos = items.map(item => {
    const od = item.orderData;
    const game = gameNameOf(item); // «110 Diamantes» solo no dice de qué juego es
    let line = `\u00B7 ${item.name}${game && !item.name.includes(game) ? ` (${game})` : ""} x${item.quantity} - S/ ${amountText(item.price * item.quantity)}`;
    const region = fnRegion(item.slug); // pavos y paquetes de Fortnite: Global o Ucrania
    if (region)       line += `\n   \uD83C\uDF0D ${EN ? "Region" : "Regi\u00F3n"}: ${region === "ua" ? (EN ? "Ukraine" : "Ucrania") : "Global"}`;
    if (od?.gameName) line += `\n   \uD83D\uDC64 ${tiktokCoins(item.slug) ? (EN ? "TikTok username" : "Usuario de TikTok") : L.ign}: ${od.gameName}`;
    if (od?.user)     line += `\n   \uD83C\uDFAE ${isShopGift(item) ? L.epic : item.tabLabel === "Lattices" ? "UID" : L.account}: ${od.user}`; // Lattices: UID de Marvel Rivals
    if (od?.platform) line += `\n   \uD83D\uDCF1 ${L.platform}: ${platformLabel(od.platform, EN)}`;
    if (od?.months)   line += `\n   \uD83D\uDCC5 ${L.duration}: ${od.months} ${od.months === 1 ? L.month : L.months}`;
    if (od?.uid)      line += `\n   \uD83C\uDD94 ID: ${od.uid}`;
    if (od?.server)   line += `\n   \uD83C\uDF0E ${usesZone(item.slug) ? "Zone ID" : L.server}: ${serverLabel(od.server, EN)}`;
    if (od?.link)     line += `\n   \uD83D\uDD17 ${item.slug.startsWith("gamepass-") ? "Gamepass" : "Discord"}: ${od.link}`;
    return line;
  }).join("\n");

  return [
    `\u2756 *${L.title}* \u2756`,
    "",
    `\uD83D\uDCCC ${L.order}: ${paying.number}`,
    `\uD83D\uDC64 ${L.client}: ${contact.name}`,
    `\uD83D\uDCE7 ${L.email}: ${contact.email}`,
    `\uD83D\uDCDE ${L.phone}: ${contact.phone}`,
    "",
    `\uD83D\uDED2 ${L.products}:`,
    productos,
    "",
    `\uD83D\uDCB3 ${L.method}: ${methodLabel(method, EN)}`,
    `\uD83D\uDCB0 ${L.total}: ${money(paying.total, paysInUsd(method))}`,
    "",
    `\uD83D\uDCC5 ${L.date}: ${fecha}`,
  ].join("\n");
}
