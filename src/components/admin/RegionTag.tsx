// Región de los pavos y paquetes de Fortnite de un pedido (Global o Ucrania): decide dónde se compra, así que se ve
// en todas las listas del panel sin tener que abrir el pedido. Sale del código del producto (lib/paymentProof → fnRegion).
import { Globe } from "lucide-react";
import { fnRegion } from "@/lib/paymentProof";
import { tone } from "@/lib/tones";

const INFO = {
  global: { text: "Global", title: "Región Global: sirve para cualquier cuenta", tone: "cyan" },
  ua: { text: "Ucrania", title: "Región Ucrania: se compra en grivnas (UAH) desde la PC y solo sirve para cuentas con esa región", tone: "warn" },
} as const;

/** Una etiqueta por región (si el pedido mezcla las dos, salen las dos). Nada si no lleva pavos ni paquetes. */
export function RegionTags({ items, long = false }: { items: { slug?: string }[]; long?: boolean }) {
  const regions = [...new Set(items.map((i) => fnRegion(i.slug)))].filter((r) => r !== null);
  return regions.map((r) => {
    const c = INFO[r];
    return (
      <span key={r} title={c.title} className="pill flex-shrink-0" style={tone(c.tone)}>
        {r === "ua"
          // Bandera dibujada: los emojis de banderas no se ven en Windows.
          ? <span aria-hidden className="h-2 w-3 rounded-[2px]" style={{ background: "linear-gradient(#0057B7 50%, #FFD700 50%)" }} />
          : <Globe size={12} aria-hidden />}
        {long ? `Región ${c.text}` : c.text}
      </span>
    );
  });
}
