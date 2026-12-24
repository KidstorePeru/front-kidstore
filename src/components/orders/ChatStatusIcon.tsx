import {
  BadgeCheck, Ban, CircleX, Clock, KeyRound, Lock, LockOpen, PackageCheck, PartyPopper, ReceiptText, Star, Ticket,
  TriangleAlert, Undo2, type LucideIcon,
} from "lucide-react";

const ICON: Record<string, LucideIcon> = {
  problem: TriangleAlert, chat_open: LockOpen, chat_closed: Lock, received: PackageCheck, reviewed: Star,
  payment_review: ReceiptText, processing: BadgeCheck, delivered: PartyPopper, rejected: CircleX, cancelled: Ban,
  refunded: Undo2, pending: Clock, club_code: Ticket, club_access: KeyRound,
};

/** Icono de un aviso de estado dentro del chat (cliente y panel). */
export default function ChatStatusIcon({ status, size = 14 }: { status?: string; size?: number }) {
  const Icon = ICON[status ?? ""] ?? Clock;
  return <Icon size={size} aria-hidden className="flex-shrink-0" />;
}
