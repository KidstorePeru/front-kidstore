// src/data/stumbleguys.ts
// Aquí el proveedor no puede comprobar el ID antes de pagar.

export interface StumbleGuysProduct {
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

export const GEMAS: StumbleGuysProduct[] = [
  { id:"sg1", slug:"sg-250-gemas", name:"250 Gemas", nameEN:"250 Gems", units:250, badge:"", img:"/stumble-guys/gemas-250.webp", description:"250 Gemas para tu cuenta de Stumble Guys.", descriptionEN:"250 Gems for your Stumble Guys account.", price:3.50, priceOld:3.50, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"sg2", slug:"sg-800-gemas", name:"800 Gemas", nameEN:"800 Gems", units:800, badge:"Popular", img:"/stumble-guys/gemas-800.webp", description:"800 Gemas para tu cuenta de Stumble Guys.", descriptionEN:"800 Gems for your Stumble Guys account.", price:7.90, priceOld:7.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"sg3", slug:"sg-1600-gemas", name:"1.600 Gemas + 75 Fichas", nameEN:"1,600 Gems + 75 Tokens", units:1600, badge:"", img:"/stumble-guys/gemas-1600.webp", description:"1.600 Gemas y 75 Fichas para tu cuenta de Stumble Guys.", descriptionEN:"1,600 Gems and 75 Tokens for your Stumble Guys account.", price:12.90, priceOld:12.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"sg4", slug:"sg-5000-gemas", name:"5.000 Gemas + 275 Fichas", nameEN:"5,000 Gems + 275 Tokens", units:5000, badge:"Mejor valor", img:"/stumble-guys/gemas-5000.webp", description:"5.000 Gemas y 275 Fichas para tu cuenta de Stumble Guys.", descriptionEN:"5,000 Gems and 275 Tokens for your Stumble Guys account.", price:29.90, priceOld:29.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
];

export const ALL_STUMBLE_GUYS_PRODUCTS: StumbleGuysProduct[] = [...GEMAS];
