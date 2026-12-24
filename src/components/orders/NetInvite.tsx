import { Check, ExternalLink, TriangleAlert, Zap } from "lucide-react";
import { netUrl } from "@/components/purchase/NetPromo";
import { NET_INVITE, NET_INVITE_LINK } from "@/lib/netInvite";
import type { NetInviteKind } from "@/lib/paymentProof";

/**
 * Pedido ya recibido (regalo de la tienda, pavos, paquete o Club): invitación a comprar la próxima vez en la web
 * automática (lib/netInvite.ts decide cuándo). Sale después de enviar o posponer la reseña, para no competir con ella.
 */
export default function NetInvite({ EN, kind }: { EN: boolean; kind: NetInviteKind }) {
  const t = NET_INVITE[EN ? "EN" : "ES"][kind];
  const link = NET_INVITE_LINK[kind];
  const warn = kind === "club"; // si compra otro con uno activo, lo pierde: es un aviso, no una ventaja
  const Icon = warn ? TriangleAlert : Check;
  return (
    <aside className="panel p-4 lg:p-5">
      <p className="flex items-start gap-2.5 text-[15px] font-bold leading-snug text-ink"><Zap size={19} aria-hidden className="mt-px flex-shrink-0 text-primary" /> {t.title}</p>
      <p className="mt-2 text-sm leading-relaxed text-muted">{t.text}</p>
      <p className="mt-2 flex items-start gap-2 text-sm font-semibold leading-snug text-ink"><Icon size={16} aria-hidden className={`mt-0.5 flex-shrink-0 ${warn ? "text-warn" : "text-ok"}`} /> {t.point}</p>
      <a href={netUrl(link.path, link.campaign)} target="_blank" rel="noopener" className="btn btn-soft mt-3 w-full">{t.cta} <ExternalLink size={15} aria-hidden /></a>
      <p className="mt-2.5 text-[13px] leading-snug text-muted">{t.note}</p>
    </aside>
  );
}
