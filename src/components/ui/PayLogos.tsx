import Image from "next/image";
import { PAYMENT_METHODS } from "@/config/payments";

/** Formas de pago: logo real a color + nombre. "scroll" = una fila que se desliza en celular. */
export default function PayLogos({ scroll = false, className = "" }: { scroll?: boolean; className?: string }) {
  return (
    <ul className={`flex gap-2 ${scroll ? "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "flex-wrap"} ${className}`}>
      {PAYMENT_METHODS.map((m) => (
        <li key={m.id} className="flex flex-shrink-0 items-center gap-2 rounded-xl border border-line bg-card py-1.5 pl-1.5 pr-3">
          <Image src={m.logo} alt="" width={28} height={28} className="h-7 w-7 rounded-lg object-cover" />
          <span className="text-[13px] font-semibold text-ink">{m.name}</span>
        </li>
      ))}
    </ul>
  );
}
