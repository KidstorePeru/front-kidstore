// src/data/leagueoflegends.ts
// Se carga entrando a la cuenta del cliente. Solo cuentas de LAN y LAS.

export interface LolProduct {
  id:            string;
  slug:          string;
  name:          string;
  nameEN:        string;
  /** Lo que se compra y lo que viene de regalo («1.275 + 105»). */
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

export const RP: LolProduct[] = [
  { id:"lol1", slug:"lol-575-rp", name:"575 RP", nameEN:"575 RP", units:575, badge:"", img:"/league-of-legends/575-rp.webp", description:"575 RP para tu cuenta de League of Legends.", descriptionEN:"575 RP for your League of Legends account.", price:18.90, priceOld:18.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol2", slug:"lol-1380-rp", name:"1.380 RP", nameEN:"1,380 RP", units:1275, bonus:105, badge:"", img:"/league-of-legends/1380-rp.webp", description:"1.380 RP para tu cuenta de League of Legends (1.275 + 105 de regalo).", descriptionEN:"1,380 RP for your League of Legends account (1,275 + 105 bonus).", price:39.90, priceOld:39.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol3", slug:"lol-2800-rp", name:"2.800 RP", nameEN:"2,800 RP", units:2525, bonus:275, badge:"", img:"/league-of-legends/2800-rp.webp", description:"2.800 RP para tu cuenta de League of Legends (2.525 + 275 de regalo).", descriptionEN:"2,800 RP for your League of Legends account (2,525 + 275 bonus).", price:74.90, priceOld:74.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol4", slug:"lol-4500-rp", name:"4.500 RP", nameEN:"4,500 RP", units:4025, bonus:475, badge:"", img:"/league-of-legends/4500-rp.webp", description:"4.500 RP para tu cuenta de League of Legends (4.025 + 475 de regalo).", descriptionEN:"4,500 RP for your League of Legends account (4,025 + 475 bonus).", price:114.90, priceOld:114.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol5", slug:"lol-6500-rp", name:"6.500 RP", nameEN:"6,500 RP", units:5750, bonus:750, badge:"", img:"/league-of-legends/6500-rp.webp", description:"6.500 RP para tu cuenta de League of Legends (5.750 + 750 de regalo).", descriptionEN:"6,500 RP for your League of Legends account (5,750 + 750 bonus).", price:164.90, priceOld:164.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol6", slug:"lol-13500-rp", name:"13.500 RP", nameEN:"13,500 RP", units:11525, bonus:1975, badge:"", img:"/league-of-legends/13500-rp.webp", description:"13.500 RP para tu cuenta de League of Legends (11.525 + 1.975 de regalo).", descriptionEN:"13,500 RP for your League of Legends account (11,525 + 1,975 bonus).", price:319.90, priceOld:319.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol7", slug:"lol-33500-rp", name:"33.500 RP", nameEN:"33,500 RP", units:28225, bonus:5275, badge:"", img:"/league-of-legends/33500-rp.webp", description:"33.500 RP para tu cuenta de League of Legends (28.225 + 5.275 de regalo).", descriptionEN:"33,500 RP for your League of Legends account (28,225 + 5,275 bonus).", price:779.90, priceOld:779.90, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
  { id:"lol8", slug:"lol-60200-rp", name:"60.200 RP", nameEN:"60,200 RP", units:49550, bonus:10650, badge:"Mejor valor", img:"/league-of-legends/60200-rp.webp", description:"60.200 RP para tu cuenta de League of Legends (49.550 + 10.650 de regalo).", descriptionEN:"60,200 RP for your League of Legends account (49,550 + 10,650 bonus).", price:1379.00, priceOld:1379.00, format:"Digital", region:"LAN / LAS", tab:"rp", tabLabel:"RP", tabLabelEN:"RP" },
];

export const ALL_LOL_PRODUCTS: LolProduct[] = [...RP];
