// src/data/fortnite.ts

export type ProductType = "pavos" | "paquete" | "club-turquia" | "club-xbox" | "battle-pass";

export interface ClubXboxOption {
  months:   number;
  label:    string;
  labelEN:  string;
  price:    number;
  priceOld: number;
  badge:    string;
}

export interface FortniteProduct {
  id:             string;
  slug:           string;
  name?:          string;
  nameEN?:        string;
  amount?:        string;
  amountEN?:      string;
  subtitle?:      string;
  subtitleEN?:    string;
  badge:          string;
  img:            string;
  description:    string;
  descriptionEN:  string;
  price:          number;
  /** Precio para cuentas con región Ucrania (se compra en UAH desde la PC). Sin él, solo hay Global. */
  priceUA?:       number;
  priceOld:       number;
  format:         string;
  region:         string;
  needsTurkey:    boolean;
  tab:            string;
  tabLabel:       string;
  tabLabelEN:     string;
  productType:    ProductType;
  monthOptions?:  ClubXboxOption[];
  /** Se deja de vender solo a partir de este instante (ms). Sin fecha: siempre a la venta. */
  availableUntil?: number;
  /** Precio rebajado entre `start` y `end` (ms). Fuera de esas fechas vale `price` / `priceUA`: vuelve solo. */
  offer?: FortniteOffer;
}

export interface FortniteOffer { price: number; priceUA?: number; start: number; end: number }

/** Tienda diaria (regalos): S/1.30 cada 100 pavos. Precio fijo por decisión del dueño: NO cambia
 *  cuando suben o bajan los pavos. Lo usan la tienda y el carrito. */
export const PEN_PER_100_VBUCKS = 1.30;

export const PAVOS: FortniteProduct[] = [
  { id:"vt1", amount:"800 V-Bucks",    amountEN:"800 V-Bucks",  priceOld:26.32, price:22.90, priceUA:20.90, badge:"",           img:"/fortnite/pavos-800-v2.webp",   description:"Ideal para comprar 1 outfit básico o varios gestos en la tienda.",       descriptionEN:"Ideal for buying 1 basic outfit or several emotes in the store.",     slug:"pavos-800",   format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
  { id:"vt2", amount:"2.400 V-Bucks",  amountEN:"2,400 V-Bucks",  priceOld:63.92, price:54.90, priceUA:50.90, badge:"Popular",    img:"/fortnite/pavos-2400-v2.webp",   description:"El paquete más popular. Alcanza para outfits de temporada y accesorios.", descriptionEN:"The most popular package. Enough for seasonal outfits and accessories.", slug:"pavos-2400",  format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
  { id:"vt3", amount:"4.500 V-Bucks",  amountEN:"4,500 V-Bucks",  priceOld:103.92,price:86.90, priceUA:81.90, badge:"Oferta",     img:"/fortnite/pavos-4500-v2.webp",   description:"Perfecto para el Pase de Batalla + varios cosméticos extra.",            descriptionEN:"Perfect for the Battle Pass + several extra cosmetics.",             slug:"pavos-4500",  format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
  { id:"vt4", amount:"12.500 V-Bucks", amountEN:"12,500 V-Bucks", priceOld:263.92,price:209.90, priceUA:199.90,badge:"Mejor valor", img:"/fortnite/pavos-12500-v2.webp",  description:"El mejor precio por V-Buck. Para coleccionistas y jugadores frecuentes.", descriptionEN:"Best price per V-Buck. For collectors and frequent players.",         slug:"pavos-12500", format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
];

// Sale de la tienda de Epic el sábado 5 de diciembre a las 7:00 pm de Lima (00:00 UTC).
const RETIRE_MOMIA = Date.UTC(2026, 11, 6, 0);

// Epic los tiene al 50 % hasta el miércoles 6 de enero de 2027 a las 7:00 pm de Lima (00:00 UTC): aquí, la mitad del
// precio normal de cada región hasta esa misma hora.
const EPIC_50: FortniteOffer = { price: 23.95, priceUA: 22.45, start: Date.UTC(2026, 11, 22, 22), end: Date.UTC(2027, 0, 7, 0) };

export const PAQUETES: FortniteProduct[] = [
  { id:"pk15", name:"Pack de inicio de Cuervo tormentoso",  nameEN:"Storm Wild Raven Starter Pack",  amount:"Traje LEGO® + Lote de decoración (7 objetos)", amountEN:"LEGO® Outfit + Decor Bundle (7 items)", priceOld:14.99, price:12.90, priceUA:11.90, badge:"Nuevo", img:"/fortnite/paquete-cuervo-tormentoso.webp", description:"Traje Cuervo tormentoso (estilo LEGO®) y 7 objetos de decoración para LEGO® Fortnite.", descriptionEN:"Storm Wild Raven Outfit (LEGO® Style) and 7 decor items for LEGO® Fortnite.", slug:"pack-inicio-cuervo-tormentoso",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk14", name:"Pack de Dorado táctico",  nameEN:"Tactical Gold Pack",  amount:"3 trajes LEGO® + 3 mochilas + 3 picos", amountEN:"3 LEGO® Outfits + 3 Back Blings + 3 Pickaxes", priceOld:56.68, price:47.90, priceUA:44.90, badge:"Nuevo", img:"/fortnite/paquete-dorado-tactico-v2.webp", description:"Aura atesorada, Límite lujoso y Foco dorada (con estilo LEGO®), cada uno con su mochila y su pico.", descriptionEN:"Three golden Outfits (with LEGO® Style), each with its own Back Bling and Pickaxe.", slug:"pack-dorado-tactico", offer: EPIC_50,  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk13", name:"Pack de Leyendas glaciales",  nameEN:"Frozen Legends Pack",  amount:"3 trajes LEGO® + 3 mochilas", amountEN:"3 LEGO® Outfits + 3 Back Blings", priceOld:56.68, price:47.90, priceUA:44.90, badge:"Nuevo", img:"/fortnite/paquete-leyendas-glaciales-v2.webp", description:"Cuervo, Dama roja y Montaraz amoroso en versión glacial (con estilo LEGO®), cada uno con su mochila.", descriptionEN:"Frozen Raven, Red Knight and Love Ranger (with LEGO® Style), each with its Back Bling.", slug:"pack-leyendas-glaciales", offer: EPIC_50,  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk12", name:"Pack de Misiones de Conejita Momia",  nameEN:"Bunny Mummy Quest Pack",  amount:"Traje LEGO® + Mochila + Pico + Envoltorio + hasta 800 paVos", amountEN:"LEGO® Outfit + Back Bling + Pickaxe + Wrap + up to 800 V-Bucks", priceOld:26.32, price:20.90, badge:"Nuevo", img:"/fortnite/paquete-conejita-momia-v2.webp", description:"Traje Conejita embalsamada (con estilo LEGO®) con mochila, pico y envoltorio. Gana hasta 800 paVos con misiones.", descriptionEN:"Bunnybone Outfit (with LEGO® Style) with Back Bling, Pickaxe and Wrap. Earn up to 800 V-Bucks with quests.", slug:"pack-misiones-conejita-momia", availableUntil: RETIRE_MOMIA,  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk16", name:"Pack de Vibras tranquilas",  nameEN:"Chill Vibez Pack",  amount:"Traje LEGO® + Mochila + Pico + Papel + 800 paVos", amountEN:"LEGO® Outfit + Back Bling + Pickaxe + Wrap + 800 V-Bucks", priceOld:26.32, price:22.90, priceUA:20.90, badge:"Nuevo", img:"/fortnite/paquete-vibras-tranquilas.webp", description:"Traje Reverie (con estilo LEGO®) con mochila, pico y papel, más 800 paVos.", descriptionEN:"Reverie Outfit (with LEGO® Style) with Back Bling, Pickaxe and Wrap, plus 800 V-Bucks.", slug:"pack-vibras-tranquilas",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
];

/** El producto en la dirección de su página. El Club Global sigue siendo «club-turquia» por dentro (pedidos, carritos y
 *  panel guardados con ese código), pero el cliente no debe leer «turquía»: es Global. */
export const urlSlug = (slug: string) => (slug === "club-turquia" ? "club-global" : slug);

export const CLUB: FortniteProduct[] = [
  { id:"c1", name:"Club de Fortnite", nameEN:"Fortnite Crew", subtitle:"Región Global", subtitleEN:"Global Region", priceOld:39.00, price:19.90, badge:"", img:"/fortnite/club-v2.webp", description:"Región global. Lo activas tú con un código o lo activamos en tu cuenta.", descriptionEN:"Global region. Activate it yourself with a code, or we activate it on your account.", slug:"club-turquia", format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"club-turquia" },
  { id:"c2", name:"Club de Fortnite", nameEN:"Fortnite Crew", subtitle:"Activación Vía Xbox", subtitleEN:"Xbox Activation", priceOld:39.90, price:19.90, badge:"", img:"/fortnite/club-v2.webp", description:"Activación mensual a través de una cuenta Xbox vinculada a Epic Games.", descriptionEN:"Monthly activation through an Xbox account linked to Epic Games.", slug:"club-xbox", format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"club-xbox",
    monthOptions:[
      { months:1, label:"1 Mes",   labelEN:"1 Month",   price:19.90, priceOld:39.90, badge:"" },
      { months:3, label:"3 Meses", labelEN:"3 Months",  price:39.99, priceOld:119.70, badge:"Popular" },
      { months:6, label:"6 Meses", labelEN:"6 Months",  price:59.99, priceOld:239.40, badge:"Mejor valor" },
    ],
  },
];

// Epic cobra los regalos de pases con dinero real y solo dice cuánto dentro del juego. Pase de LEGO: sin ese precio no hay
// tachado (priceOld = price); comprarlo para uno mismo cuesta 1200 pavos (dato del dueño, 27 dic 2026).
export const BATTLE_PASSES: FortniteProduct[] = [
  { id:"bp1", name:"Pase de Batalla", nameEN:"Battle Pass",    subtitle:"Temporada actual — 950 V-Bucks",     subtitleEN:"Current season — 950 V-Bucks",     priceOld:26.32, price:22.90, badge:"Popular", img:"/fortnite/battle-pass.jpg", description:"Más de 100 recompensas durante la temporada.",                                        descriptionEN:"Over 100 rewards throughout the season.",                                           slug:"pase-batalla", format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"battle-pass" },
  { id:"bp4", name:"Pase de LEGO",    nameEN:"LEGO Pass",      subtitle:"LEGO Fortnite — 1200 V-Bucks",       subtitleEN:"LEGO Fortnite — 1200 V-Bucks",       priceOld:24.90, price:24.90, badge:"",        img:"/fortnite/lego-pass.jpg",   description:"Cosméticos exclusivos para el modo de construcción LEGO Fortnite.",                  descriptionEN:"Exclusive cosmetics for LEGO Fortnite building mode.",                              slug:"pase-lego",    format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"battle-pass" },
];

export const ALL_FORTNITE_PRODUCTS: FortniteProduct[] = [...PAVOS, ...PAQUETES, ...CLUB, ...BATTLE_PASSES];

/** ¿Se vende en este instante? Los productos con fecha de retiro desaparecen solos. */
export function isOnSale(p: { availableUntil?: number }, now: number): boolean {
  return p.availableUntil == null || now < p.availableUntil;
}

interface Offerable { price?: number; priceUA?: number; priceOld?: number; badge?: string; offer?: FortniteOffer }

/** El producto como se vende en este instante. Con una oferta en marcha: su precio rebajado y, tachado, el precio normal
 *  de la tienda (así el descuento es real); `priceOldUA` es el tachado de la región Ucrania. */
export function productAt<T extends Offerable>(p: T, now: number): T & { priceOldUA?: number; offerEnd?: number } {
  const o = p.offer;
  if (!o || now < o.start || now >= o.end) return p;
  const ua = o.priceUA != null ? { priceUA: o.priceUA, priceOldUA: p.priceUA } : {};
  return { ...p, price: o.price, priceOld: p.price, ...ua, badge: "Oferta", offerEnd: o.end };
}

/** Instantes en que algún producto se retira o empieza o termina su oferta (para actualizar la página abierta). */
export const FORTNITE_CHANGES: number[] = ALL_FORTNITE_PRODUCTS
  .flatMap((p) => [p.availableUntil, p.offer?.start, p.offer?.end]).filter((t) => t != null);

/** El último de esos instantes que ya pasó (0 si ninguno): basta con él para saber qué se vende y a cuánto. */
export function fortniteClock(now = Date.now()): number {
  return Math.max(0, ...FORTNITE_CHANGES.filter((t) => t <= now));
}
