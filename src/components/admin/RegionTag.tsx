// Región de los pavos y paquetes de Fortnite de un pedido (Global o Ucrania): decide dónde se compra, así que se ve
// en todas las listas del panel sin tener que abrir el pedido. Sale del código del producto (lib/paymentProof → fnRegion).
import { Globe } from "lucide-react";
import { fnRegion } from "@/lib/paymentProof";

const INFO = {
  global: { text: "Global", title: "Región Global: sirve para cualquier cuenta", color: "#7DD3FC", bg: "rgba(56,189,248,0.13)", border: "rgba(56,189,248,0.38)" },
  ua: { text: "Ucrania", title: "Región Ucrania: se compra en grivnas (UAH) desde la PC y solo sirve para cuentas con esa región", color: "#FDE68A", bg: "rgba(250,204,21,0.13)", border: "rgba(250,204,21,0.42)" },
};

/** Una etiqueta por región (si el pedido mezcla las dos, salen las dos). Nada si no lleva pavos ni paquetes. */
export function RegionTags({ items, long = false }: { items: { slug?: string }[]; long?: boolean }) {
  const regions = [...new Set(items.map((i) => fnRegion(i.slug)))].filter((r) => r !== null);
  return regions.map((r) => {
    const c = INFO[r];
    return (
      <span key={r} title={c.title} className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap flex-shrink-0"
        style={{ background: c.bg, color: c.color, border: `1px solid ${c.border}` }}>
        {r === "ua"
          // Bandera dibujada: los emojis de banderas no se ven en Windows.
          ? <span aria-hidden className="w-3 h-2 rounded-[2px]" style={{ background: "linear-gradient(#0057B7 50%, #FFD700 50%)" }} />
          : <Globe size={10} aria-hidden />}
        {long ? `Región ${c.text}` : c.text}
      </span>
    );
  });
}
