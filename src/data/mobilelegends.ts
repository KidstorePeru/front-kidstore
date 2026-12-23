// src/data/mobilelegends.ts
// Mobile Legends: Bang Bang. Para recargar pide el ID de usuario y el Zone ID (el número entre paréntesis).

export interface MobileLegendsProduct {
  id:            string;
  slug:          string;
  name:          string;
  nameEN:        string;
  /** Lo que se compra y lo que viene de regalo («310 + 31»). */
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

export const DIAMANTES_ML: MobileLegendsProduct[] = [
  { id:"ml1", slug:"ml-86-diamantes", name:"86 Diamantes", nameEN:"86 Diamonds", units:78, bonus:8, badge:"", img:"/mobile-legends/diamantes-86.webp", description:"78 Diamantes más 8 de regalo para tu cuenta de Mobile Legends.", descriptionEN:"78 Diamonds plus 8 bonus for your Mobile Legends account.", price:4.90, priceOld:4.90, format:"Digital", region:"Global", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ml2", slug:"ml-172-diamantes", name:"172 Diamantes", nameEN:"172 Diamonds", units:156, bonus:16, badge:"", img:"/mobile-legends/diamantes-172.webp", description:"156 Diamantes más 16 de regalo para tu cuenta de Mobile Legends.", descriptionEN:"156 Diamonds plus 16 bonus for your Mobile Legends account.", price:9.80, priceOld:9.80, format:"Digital", region:"Global", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ml3", slug:"ml-257-diamantes", name:"257 Diamantes", nameEN:"257 Diamonds", units:234, bonus:23, badge:"Popular", img:"/mobile-legends/diamantes-257.webp", description:"234 Diamantes más 23 de regalo para tu cuenta de Mobile Legends.", descriptionEN:"234 Diamonds plus 23 bonus for your Mobile Legends account.", price:14.50, priceOld:14.50, format:"Digital", region:"Global", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ml4", slug:"ml-514-diamantes", name:"514 Diamantes", nameEN:"514 Diamonds", units:514, badge:"", img:"/mobile-legends/diamantes-514.webp", description:"514 Diamantes para tu cuenta de Mobile Legends.", descriptionEN:"514 Diamonds for your Mobile Legends account.", price:28.90, priceOld:28.90, format:"Digital", region:"Global", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ml5", slug:"ml-706-diamantes", name:"706 Diamantes", nameEN:"706 Diamonds", units:625, bonus:81, badge:"", img:"/mobile-legends/diamantes-706.webp", description:"625 Diamantes más 81 de regalo para tu cuenta de Mobile Legends.", descriptionEN:"625 Diamonds plus 81 bonus for your Mobile Legends account.", price:38.90, priceOld:38.90, format:"Digital", region:"Global", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
  { id:"ml6", slug:"ml-2195-diamantes", name:"2.195 Diamantes", nameEN:"2,195 Diamonds", units:1860, bonus:335, badge:"Mejor valor", img:"/mobile-legends/diamantes-2195.webp", description:"1.860 Diamantes más 335 de regalo para tu cuenta de Mobile Legends.", descriptionEN:"1,860 Diamonds plus 335 bonus for your Mobile Legends account.", price:116.90, priceOld:116.90, format:"Digital", region:"Global", tab:"diamantes", tabLabel:"Diamantes", tabLabelEN:"Diamonds" },
];

export const PASES_ML: MobileLegendsProduct[] = [
  { id:"ml7", slug:"ml-pase-semanal", name:"Pase Semanal de Diamantes", nameEN:"Weekly Diamond Pass", units:220, badge:"Mejor valor", img:"/mobile-legends/pase-semanal.webp", description:"220 Diamantes en total: 80 al momento y 20 cada día que entres al juego, por 7 días.", descriptionEN:"220 Diamonds in total: 80 right away and 20 each day you log in, for 7 days.", price:6.20, priceOld:6.20, format:"Digital", region:"Global", tab:"pases", tabLabel:"Pase Semanal", tabLabelEN:"Weekly Pass" },
];

export const ALL_MOBILE_LEGENDS_PRODUCTS: MobileLegendsProduct[] = [...DIAMANTES_ML, ...PASES_ML];
