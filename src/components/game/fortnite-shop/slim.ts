// La tienda de hoy en pequeño: lo justo para que las tarjetas salgan dibujadas del servidor (nombre, precio, foto y
// colores). El catálogo completo (qué incluye, estilos, descripción…) lo pide después el navegador, sin que se note.
import {
  buildCategories, plainText, sectionDomId,
  type ImagePreset, type Offer, type ShopModel,
} from "./model";
import type { OfferKind, ShopText } from "./i18n";
import { inTakeover, sectionBackground, shopDay } from "./sectionMeta";

interface SlimOffer {
  id: string; title: string; subtitle?: string; kind: OfferKind; preset: ImagePreset; cols: Offer["cols"];
  img: string; gradient: string; text: string; final: number; regular?: number;
  pill?: NonNullable<Offer["pill"]>; features?: string[]; out?: string; type?: string; bundle?: true;
}
export interface SlimShop {
  /** data.date del catálogo (medianoche UTC del día de la tienda). */
  date: string;
  /** Copia guardada: el proveedor no respondió. */
  stale: boolean;
  sections: {
    id: string; name: string; rank: number; index: number; category: string | null; subtitle: string | null;
    groups: { id: number; displayType: string; offers: SlimOffer[] }[];
  }[];
}

export function slimShop(shop: ShopModel, date: string, stale: boolean): SlimShop {
  return {
    date, stale,
    sections: shop.sections.map((s) => ({
      id: s.id, name: s.name, rank: s.rank, index: s.index, category: s.category, subtitle: s.subtitle,
      groups: s.groups.map((g) => ({
        id: g.id, displayType: g.displayType,
        offers: g.offers.map((o) => ({
          id: o.id, title: o.title, ...(o.subtitle && { subtitle: o.subtitle }), kind: o.kind, preset: o.preset, cols: o.cols,
          img: o.images[0], gradient: o.colors.gradient, text: o.colors.text,
          final: o.price.final, ...(o.price.regular > o.price.final && { regular: o.price.regular }),
          ...(o.pill && { pill: o.pill }), ...(o.features.length && { features: o.features }),
          ...(o.outDate && { out: o.outDate }), ...(o.typeLabel && { type: o.typeLabel }), ...(o.isBundle && { bundle: true as const }),
        })),
      })),
    })),
  };
}

/** Vuelve a la forma que usan las tarjetas. Los detalles quedan vacíos hasta que llega el catálogo completo. */
export function expandShop(slim: SlimShop, t: ShopText): ShopModel {
  const nf = new Intl.NumberFormat(t.locale);
  const day = shopDay(slim.date), dressed = inTakeover(slim.sections.map((s) => s.id));
  let order = 0;
  const sections = slim.sections.map((s) => ({
    ...s,
    domId: sectionDomId(s.id),
    background: sectionBackground(s.id, [s.name], day, dressed),
    groups: s.groups.map((g) => ({
      ...g,
      offers: g.offers.map((o): Offer => {
        const regular = o.regular ?? o.final;
        return {
          id: o.id, order: order++, sortPriority: 0, title: o.title, subtitle: o.subtitle ?? null, kind: o.kind,
          isBundle: Boolean(o.bundle), preset: o.preset, cols: o.cols, images: [o.img],
          colors: { gradient: o.gradient, text: o.text, accent: o.text },
          price: { final: o.final, regular, formattedFinal: nf.format(o.final), formattedRegular: nf.format(regular) },
          pill: o.pill ?? null, features: o.features ?? [], offerTag: null, outDate: o.out,
          description: null, typeLabel: o.type ?? null, rarityLabel: null, setText: null, track: null,
          variants: [], included: [], searchText: plainText(`${o.title} ${o.subtitle ?? ""}`),
        };
      }),
    })),
  }));
  return { sections, categories: buildCategories(sections) };
}
