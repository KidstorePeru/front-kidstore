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
  priceOld:       number;
  format:         string;
  region:         string;
  needsTurkey:    boolean;
  tab:            string;
  tabLabel:       string;
  tabLabelEN:     string;
  productType:    ProductType;
  monthOptions?:  ClubXboxOption[];
}

export const PAVOS: FortniteProduct[] = [
  { id:"vt1", amount:"800 V-Bucks",    amountEN:"800 V-Bucks",  priceOld:26.32, price:20.90, badge:"",           img:"/fortnite/vbucks-1000.png",   description:"Ideal para comprar 1 outfit básico o varios gestos en la tienda.",       descriptionEN:"Ideal for buying 1 basic outfit or several emotes in the store.",     slug:"pavos-800",   format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
  { id:"vt2", amount:"2.400 V-Bucks",  amountEN:"2,400 V-Bucks",  priceOld:63.92, price:52.90, badge:"Popular",    img:"/fortnite/vbucks-2800.png",   description:"El paquete más popular. Alcanza para outfits de temporada y accesorios.", descriptionEN:"The most popular package. Enough for seasonal outfits and accessories.", slug:"pavos-2400",  format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
  { id:"vt3", amount:"4.500 V-Bucks",  amountEN:"4,500 V-Bucks",  priceOld:103.92,price:76.90, badge:"Oferta",     img:"/fortnite/vbucks-5000.png",   description:"Perfecto para el Pase de Batalla + varios cosméticos extra.",            descriptionEN:"Perfect for the Battle Pass + several extra cosmetics.",             slug:"pavos-4500",  format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
  { id:"vt4", amount:"12.500 V-Bucks", amountEN:"12,500 V-Bucks", priceOld:263.92,price:179.90,badge:"Mejor valor", img:"/fortnite/vbucks-13500.png",  description:"El mejor precio por V-Buck. Para coleccionistas y jugadores frecuentes.", descriptionEN:"Best price per V-Buck. For collectors and frequent players.",         slug:"pavos-12500", format:"Digital", region:"Global", needsTurkey:false, tab:"pavos", tabLabel:"Recarga de Pavos", tabLabelEN:"V-Bucks Recharge", productType:"pavos" },
];

export const PAQUETES: FortniteProduct[] = [
  { id:"pk14", name:"Pack de Dorado táctico",  nameEN:"Tactical Gold Pack",  amount:"3 trajes LEGO® + 3 mochilas + 3 picos", amountEN:"3 LEGO® Outfits + 3 Back Blings + 3 Pickaxes", priceOld:56.68, price:37.90, badge:"Nuevo", img:"/fortnite/paquete-dorado-tactico.webp", description:"Aura atesorada, Límite lujoso y Foco dorada (con estilo LEGO®), cada uno con su mochila y su pico.", descriptionEN:"Three golden Outfits (with LEGO® Style), each with its own Back Bling and Pickaxe.", slug:"pack-dorado-tactico",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk13", name:"Pack de Leyendas glaciales",  nameEN:"Frozen Legends Pack",  amount:"3 trajes LEGO® + 3 mochilas", amountEN:"3 LEGO® Outfits + 3 Back Blings", priceOld:56.68, price:37.90, badge:"Nuevo", img:"/fortnite/paquete-leyendas-glaciales.webp", description:"Cuervo, Dama roja y Montaraz amoroso en versión glacial (con estilo LEGO®), cada uno con su mochila.", descriptionEN:"Frozen Raven, Red Knight and Love Ranger (with LEGO® Style), each with its Back Bling.", slug:"pack-leyendas-glaciales",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk11", name:"Pack de Leyendas de Anime",  nameEN:"Anime Legends Pack",  amount:"3 trajes LEGO® + 3 mochilas + 3 picos + gesto", amountEN:"3 LEGO® Outfits + 3 Back Blings + 3 Pickaxes + Emote", priceOld:63.92, price:49.90, badge:"Nuevo", img:"/fortnite/paquete-leyendas-de-anime.webp", description:"Midas, Rox y Penny (con estilo LEGO®) con sus mochilas y picos, más el gesto Kartcito.", descriptionEN:"Midas, Rox and Penny (with LEGO® Style) with their Back Blings and Pickaxes, plus the Lil' Kart Emote.", slug:"pack-leyendas-de-anime",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk12", name:"Pack de Misiones de Conejita Momia",  nameEN:"Bunny Mummy Quest Pack",  amount:"Traje LEGO® + Mochila + Pico + Envoltorio + hasta 800 paVos", amountEN:"LEGO® Outfit + Back Bling + Pickaxe + Wrap + up to 800 V-Bucks", priceOld:26.32, price:20.90, badge:"Nuevo", img:"/fortnite/paquete-conejita-momia.webp", description:"Traje Conejita embalsamada (con estilo LEGO®) con mochila, pico y envoltorio. Gana hasta 800 paVos con misiones.", descriptionEN:"Bunnybone Outfit (with LEGO® Style) with Back Bling, Pickaxe and Wrap. Earn up to 800 V-Bucks with quests.", slug:"pack-misiones-conejita-momia",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk5", name:"Paquete de Inicio Operación Brillante",  nameEN:"Operation Brite Starter Pack",  amount:"Outfit + Mochila + Lote de decoración (13 objetos)", amountEN:"Outfit + Back Bling + Decoration Pack (13 items)", priceOld:14.99, price:11.90, badge:"",                   img:"/fortnite/operation-brite.png",   description:"Traje Bombardera brillante, su mochila y 13 objetos de decoración para LEGO® Fortnite.",                                                                     descriptionEN:"Bright Bomber Outfit, its Back Bling and 13 decoration items for LEGO® Fortnite.",                                                                          slug:"operation-brite-starter-pack",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
  { id:"pk9", name:"Paquete Ruptura de la computadora central",  nameEN:"Mainframe Break Pack",  amount:"Atuendo LEGO® + Mochila + Pico + Papel + 800 paVos", amountEN:"LEGO® Outfit + Back Bling + Pickaxe + Wrap + 800 V-Bucks", priceOld:26.32, price:20.90, badge:"",                   img:"/fortnite/paquete-ruptura-central.webp",   description:"Traje Zoe Clash (con estilo LEGO®) con mochila, pico y envoltorio, más 800 paVos.",                                                                     descriptionEN:"Zoe Clash Outfit (with LEGO® Style) with Back Bling, Pickaxe and Wrap, plus 800 V-Bucks.",                                                                          slug:"mainframe-break-pack",  format:"Digital", region:"Global", needsTurkey:false, tab:"paquetes", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"paquete" },
];

export const CLUB: FortniteProduct[] = [
  { id:"c1", name:"Club de Fortnite", nameEN:"Fortnite Crew", subtitle:"Región Turquía", subtitleEN:"Turkey Region", priceOld:39.00, price:24.90, badge:"", img:"/fortnite/club.png", description:"Activación directa en tu cuenta Epic con región TRY.", descriptionEN:"Direct activation on your Epic account with TRY region.", slug:"club-turquia", format:"Digital", region:"Turquía", needsTurkey:true, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"club-turquia" },
  { id:"c2", name:"Club de Fortnite", nameEN:"Fortnite Crew", subtitle:"Activación Vía Xbox", subtitleEN:"Xbox Activation", priceOld:39.90, price:19.90, badge:"", img:"/fortnite/club.png", description:"Activación mensual a través de una cuenta Xbox vinculada a Epic Games.", descriptionEN:"Monthly activation through an Xbox account linked to Epic Games.", slug:"club-xbox", format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"club-xbox",
    monthOptions:[
      { months:1, label:"1 Mes",   labelEN:"1 Month",   price:19.90, priceOld:39.90, badge:"" },
      { months:3, label:"3 Meses", labelEN:"3 Months",  price:39.99, priceOld:119.70, badge:"Popular" },
      { months:6, label:"6 Meses", labelEN:"6 Months",  price:59.99, priceOld:239.40, badge:"Mejor valor" },
    ],
  },
];

export const BATTLE_PASSES: FortniteProduct[] = [
  { id:"bp1", name:"Pase de Batalla", nameEN:"Battle Pass",    subtitle:"Temporada actual — 950 V-Bucks",     subtitleEN:"Current season — 950 V-Bucks",     priceOld:26.32, price:20.90, badge:"Popular", img:"/fortnite/battle-pass.jpg", description:"Más de 100 recompensas durante la temporada.",                                        descriptionEN:"Over 100 rewards throughout the season.",                                           slug:"pase-batalla", format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"battle-pass" },
  { id:"bp2", name:"Pase OG",         nameEN:"OG Pass",        subtitle:"Fortnite OG — 950 V-Bucks",          subtitleEN:"Fortnite OG — 950 V-Bucks",          priceOld:26.32, price:20.90, badge:"",        img:"/fortnite/og-pass.jpg",     description:"Revive la época dorada de Fortnite con cosméticos del modo OG.",                       descriptionEN:"Relive the golden era of Fortnite with OG mode cosmetics.",                         slug:"pase-og",      format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"battle-pass" },
  { id:"bp3", name:"Pase Musical",    nameEN:"Festival Pass",  subtitle:"Fortnite Festival — 950 V-Bucks",    subtitleEN:"Fortnite Festival — 950 V-Bucks",    priceOld:44.90, price:34.90, badge:"",        img:"/fortnite/music-pass.jpg",  description:"Desbloquea instrumentos, outfits y recompensas del modo Festival.",                    descriptionEN:"Unlock instruments, outfits and Festival mode rewards.",                            slug:"pase-musical", format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"battle-pass" },
  { id:"bp4", name:"Pase de LEGO",    nameEN:"LEGO Pass",      subtitle:"LEGO Fortnite — 950 V-Bucks",        subtitleEN:"LEGO Fortnite — 950 V-Bucks",        priceOld:44.90, price:34.90, badge:"",        img:"/fortnite/lego-pass.jpg",   description:"Cosméticos exclusivos para el modo de construcción LEGO Fortnite.",                  descriptionEN:"Exclusive cosmetics for LEGO Fortnite building mode.",                              slug:"pase-lego",    format:"Digital", region:"Global", needsTurkey:false, tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes", productType:"battle-pass" },
];

export const ALL_FORTNITE_PRODUCTS: FortniteProduct[] = [...PAVOS, ...PAQUETES, ...CLUB, ...BATTLE_PASSES];
