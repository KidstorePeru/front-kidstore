"use client";
import { useState } from "react";
import Image from "next/image";
import { Gamepad2 } from "lucide-react";
import { type GameKey, gameOf, idNameOf, productGroup, usesZone } from "@/lib/paymentProof";
import type { TrackedOrder } from "./OrderView";

/** Nombre del método de pago como lo ve el cliente [ES, EN]. */
const METHOD_LABEL: Record<string, [string, string]> = {
  yape: ["Yape", "Yape"], plin: ["Plin", "Plin"],
  transferencia: ["Transferencia bancaria", "Bank transfer"], bcp: ["Transferencia BCP", "BCP transfer"],
  paypal: ["PayPal", "PayPal"], binance: ["Binance Pay", "Binance Pay"],
};
// Portada del juego para un producto guardado sin imagen.
const COVER: Record<GameKey | "fortnite", string> = {
  fortnite: "fortnite", wildrift: "wild-rift", marvelrivals: "marvel-rivals", pokemongo: "pokemon-go", genshin: "genshin-impact", hsr: "honkai-star-rail",
  zzz: "zenless-zone-zero", wuwa: "wuthering-waves", hok: "honor-of-kings", freefire: "free-fire", bloodstrike: "blood-strike", mlbb: "mobile-legends",
  stumbleguys: "stumble-guys", tft: "team-fight-tactics", rocketleague: "rocket-league", roblox: "roblox", discord: "discord",
};
export const money = (n: number, currency: string) => `${currency === "USD" ? "$" : "S/"} ${n.toFixed(2)}`;

type Item = TrackedOrder["items"][number];

/** A qué cuenta va: «UID: 7001…», «Usuario: @Ana». Solo si el servidor lo manda. */
function account(item: Item, EN: boolean): string {
  const d = item.details ?? {};
  const user = gameOf(item.id) === "roblox" ? (EN ? "Roblox username" : "Usuario de Roblox") : !gameOf(item.id) && productGroup(item.id) ? "Epic ID"
    : gameOf(item.id) === "pokemongo" ? (EN ? "Trainer name" : "Nombre de entrenador") : (EN ? "Username" : "Usuario");
  const id = idNameOf(item.id);
  return [
    d.gameName && `${user}: ${d.gameName}`,
    d.uid && `${EN ? (id === "UID" ? "UID" : id === "ID de jugador" ? "Player ID" : "User ID") : id}: ${d.uid}`,
    d.server && `${usesZone(item.id) ? "Zone ID" : EN ? "Server" : "Servidor"}: ${d.server}`,
  ].filter(Boolean).join(" · ");
}

function Thumb({ item }: { item: Item }) {
  const group = productGroup(item.id);
  const cover = group ? `/games/${COVER[gameOf(item.id) ?? "fortnite"]}.jpg` : null;
  const [src, setSrc] = useState<string | null>(item.image || cover);
  return (
    <span className="stage relative flex h-[60px] w-[60px] flex-shrink-0 items-center justify-center overflow-hidden rounded-xl">
      {src ? <Image src={src} alt="" fill sizes="60px" className={src === cover ? "object-cover" : "object-contain p-1"} onError={() => setSrc(src === cover ? null : cover)} />
        : <Gamepad2 size={24} aria-hidden className="text-white/80" />}
    </span>
  );
}

export default function OrderItems({ order, EN }: { order: TrackedOrder; EN: boolean }) {
  return (
    <>
      <ul className="space-y-3.5">
        {order.items.map((it, i) => (
          <li key={`${it.id}-${i}`} className="flex items-center gap-3">
            <Thumb item={it} />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-bold leading-snug text-ink [overflow-wrap:anywhere]">{it.name}{it.quantity > 1 ? ` ×${it.quantity}` : ""}</p>
              {account(it, EN) && <p className="mt-0.5 text-[13px] leading-snug text-muted [overflow-wrap:anywhere]">{account(it, EN)}</p>}
            </div>
            <span className="flex-shrink-0 text-sm font-semibold text-muted">{money(it.price * it.quantity, "PEN")}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1.5 border-t border-line pt-3.5 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-muted">{EN ? "Payment method" : "Método de pago"}</dt>
          <dd className="font-semibold text-ink">{METHOD_LABEL[order.paymentMethod]?.[EN ? 1 : 0] ?? <span className="capitalize">{order.paymentMethod}</span>}</dd></div>
        <div className="flex items-baseline justify-between gap-3"><dt className="text-muted">Total</dt><dd className="text-xl font-extrabold text-ink">{money(order.total, order.currency)}</dd></div>
      </dl>
      {order.currency === "USD" && (
        <p className="mt-2 text-[13px] leading-snug text-subtle">
          {EN ? "Item prices in soles; the total is what you paid in dollars (includes the payment method fee)."
              : "Precios de los productos en soles; el total es lo que pagaste en dólares (incluye la comisión del método de pago)."}
        </p>
      )}
    </>
  );
}
