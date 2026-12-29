import {
  BadgeCheck, Ban, CircleX, Clock, Coins, KeyRound, Lock, LockOpen, MessageSquareLock, PackageCheck, PartyPopper, QrCode, ReceiptText, RotateCw, Smartphone, Star,
  ThumbsUp, Ticket, TriangleAlert, Undo2, UserPen, UserX, type LucideIcon,
} from "lucide-react";

const ICON: Record<string, LucideIcon> = {
  problem: TriangleAlert, chat_open: LockOpen, chat_closed: Lock, received: PackageCheck, reviewed: Star,
  payment_review: ReceiptText, processing: BadgeCheck, delivered: PartyPopper, rejected: CircleX, cancelled: Ban,
  refunded: Undo2, pending: Clock, club_code: Ticket, club_access: KeyRound,
  tt_ready: Smartphone, tt_qr: QrCode, tt_ok: ThumbsUp, tt_code: MessageSquareLock, tt_code_sent: KeyRound, tt_open: Coins, tt_again: RotateCw, tt_other: UserX, tt_user: UserPen,
};

/** Icono de un aviso de estado dentro del chat (cliente y panel). */
export default function ChatStatusIcon({ status, size = 14 }: { status?: string; size?: number }) {
  const Icon = ICON[status ?? ""] ?? Clock;
  return <Icon size={size} aria-hidden className="flex-shrink-0" />;
}
