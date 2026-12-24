// src/data/freefire.ts
// Solo cuentas de Latinoamérica: Free Fire carga los Diamantes por región.

export interface FreeFireProduct {
  id:            string;
  slug:          string;
  name:          string;
  nameEN:        string;
  /** Lo que se compra y lo que viene de regalo («310 + 31»). En las tarjetas, el total de Diamantes; en el pase, 1. */
  units:         number;
  bonus?:        number;
  badge:         string;
  img:           string;
  description:   string;
  descriptionEN: string;
  price:         number;
  priceOld:      number;
  format:        string;
  region:        string;
  tab:           string;
  tabLabel:      string;
  tabLabelEN:    string;
}

export const DIAMANTES_FF: FreeFireProduct[] = [
  { id:"ff1", slug:"ff-110-diamantes", name:"110 Diamantes", nameEN:"110 Diamonds", units:100, bonus:10, badge:"", img:"/free-fire/diamantes-110.webp", description:"100 Diamantes más 10 de regalo para tu cuenta de Free Fire.", descriptionEN:"100 Diamonds plus 10 bonus for your Free Fire account.", price:3.30, priceOld:3.30, format:"Digital", region:"Latinoamérica", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ff2", slug:"ff-341-diamantes", name:"341 Diamantes", nameEN:"341 Diamonds", units:310, bonus:31, badge:"Popular", img:"/free-fire/diamantes-341.webp", description:"310 Diamantes más 31 de regalo para tu cuenta de Free Fire.", descriptionEN:"310 Diamonds plus 31 bonus for your Free Fire account.", price:9.50, priceOld:9.50, format:"Digital", region:"Latinoamérica", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ff3", slug:"ff-572-diamantes", name:"572 Diamantes", nameEN:"572 Diamonds", units:520, bonus:52, badge:"", img:"/free-fire/diamantes-572.webp", description:"520 Diamantes más 52 de regalo para tu cuenta de Free Fire.", descriptionEN:"520 Diamonds plus 52 bonus for your Free Fire account.", price:15.50, priceOld:15.50, format:"Digital", region:"Latinoamérica", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ff4", slug:"ff-1166-diamantes", name:"1.166 Diamantes", nameEN:"1,166 Diamonds", units:1060, bonus:106, badge:"", img:"/free-fire/diamantes-1166.webp", description:"1.060 Diamantes más 106 de regalo para tu cuenta de Free Fire.", descriptionEN:"1,060 Diamonds plus 106 bonus for your Free Fire account.", price:29.90, priceOld:29.90, format:"Digital", region:"Latinoamérica", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ff5", slug:"ff-2398-diamantes", name:"2.398 Diamantes", nameEN:"2,398 Diamonds", units:2180, bonus:218, badge:"", img:"/free-fire/diamantes-2398.webp", description:"2.180 Diamantes más 218 de regalo para tu cuenta de Free Fire.", descriptionEN:"2,180 Diamonds plus 218 bonus for your Free Fire account.", price:58.90, priceOld:58.90, format:"Digital", region:"Latinoamérica", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ff6", slug:"ff-6160-diamantes", name:"6.160 Diamantes", nameEN:"6,160 Diamonds", units:5600, bonus:560, badge:"Mejor valor", img:"/free-fire/diamantes-6160.webp", description:"5.600 Diamantes más 560 de regalo para tu cuenta de Free Fire.", descriptionEN:"5,600 Diamonds plus 560 bonus for your Free Fire account.", price:149.90, priceOld:149.90, format:"Digital", region:"Latinoamérica", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
];

// Cantidades de Garena para Perú (su centro de recarga, 23 dic 2026): semanal 60 + 40 por día (340), mensual 300 + 50 por
// día (1.800). En otras regiones son otras. El pase es el normal (Premium), no el Premium Plus con 50 niveles.
export const PASES_FF: FreeFireProduct[] = [
  { id:"ff7", slug:"ff-pase-booyah", name:"Pase Booyah", nameEN:"Booyah Pass", units:1, badge:"", img:"/free-fire/pase-booyah.webp", description:"Desbloquea las recompensas premium del Pase Booyah de la temporada actual de Free Fire.", descriptionEN:"Unlocks the premium rewards of Free Fire's current Booyah Pass season.", price:11.00, priceOld:11.00, format:"Digital", region:"Latinoamérica", tab:"pases", tabLabel:"Pases y tarjetas", tabLabelEN:"Passes & memberships" },
  { id:"ff8", slug:"ff-tarjeta-semanal", name:"Tarjeta Semanal", nameEN:"Weekly Membership", units:340, badge:"", img:"/free-fire/tarjeta-semanal.webp", description:"340 Diamantes en total: 60 al momento y 40 cada día que entres a recogerlos, por 7 días.", descriptionEN:"340 Diamonds in total: 60 right away and 40 each day you log in to collect them, for 7 days.", price:8.00, priceOld:8.00, format:"Digital", region:"Latinoamérica", tab:"pases", tabLabel:"Pases y tarjetas", tabLabelEN:"Passes & memberships" },
  { id:"ff9", slug:"ff-tarjeta-mensual", name:"Tarjeta Mensual", nameEN:"Monthly Membership", units:1800, badge:"Mejor valor", img:"/free-fire/tarjeta-mensual.webp", description:"1.800 Diamantes en total: 300 al momento y 50 cada día que entres a recogerlos, por 30 días.", descriptionEN:"1,800 Diamonds in total: 300 right away and 50 each day you log in to collect them, for 30 days.", price:35.90, priceOld:35.90, format:"Digital", region:"Latinoamérica", tab:"pases", tabLabel:"Pases y tarjetas", tabLabelEN:"Passes & memberships" },
];

export const ALL_FREE_FIRE_PRODUCTS: FreeFireProduct[] = [...DIAMANTES_FF, ...PASES_FF];
