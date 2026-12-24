import { Ban, BadgeCheck, CircleX, Clock, PackageCheck, ReceiptText, Undo2, type LucideIcon } from "lucide-react";
import { orderStatus } from "@/lib/orderStatus";
import { tone } from "@/lib/tones";

const ICON: Record<string, LucideIcon> = {
  pending: Clock, payment_review: ReceiptText, processing: BadgeCheck, delivered: PackageCheck,
  rejected: CircleX, cancelled: Ban, refunded: Undo2,
};

/** Estado de un pedido para el cliente (icono + nombre, nunca solo el color). */
export default function StatusPill({ status, EN, className = "" }: { status: string; EN: boolean; className?: string }) {
  const s = orderStatus(status);
  const Icon = ICON[status] ?? Clock;
  return (
    <span className={`pill ${className}`} style={tone(s.tone)}>
      <Icon size={14} aria-hidden /> {EN ? s.en : s.es}
    </span>
  );
}
