// src/data/bloodstrike.ts
// Los pases (Élite y Premium) no se venden todavía: falta confirmar cuántos se pueden comprar por temporada.

export interface BloodStrikeProduct {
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

export const ORO: BloodStrikeProduct[] = [
  { id:"bs1", slug:"bs-105-oro", name:"105 de Oro", nameEN:"105 Gold", units:100, bonus:5, badge:"", img:"/blood-strike/oro-105.webp", description:"100 de Oro más 5 de regalo para tu cuenta de Blood Strike.", descriptionEN:"100 Gold plus 5 bonus for your Blood Strike account.", price:3.00, priceOld:3.00, format:"Digital", region:"Global", tab:"oro", tabLabel:"Oro", tabLabelEN:"Gold" },
  { id:"bs2", slug:"bs-320-oro", name:"320 de Oro", nameEN:"320 Gold", units:300, bonus:20, badge:"Popular", img:"/blood-strike/oro-320.webp", description:"300 de Oro más 20 de regalo para tu cuenta de Blood Strike.", descriptionEN:"300 Gold plus 20 bonus for your Blood Strike account.", price:8.90, priceOld:8.90, format:"Digital", region:"Global", tab:"oro", tabLabel:"Oro", tabLabelEN:"Gold" },
  { id:"bs3", slug:"bs-540-oro", name:"540 de Oro", nameEN:"540 Gold", units:500, bonus:40, badge:"", img:"/blood-strike/oro-540.webp", description:"500 de Oro más 40 de regalo para tu cuenta de Blood Strike.", descriptionEN:"500 Gold plus 40 bonus for your Blood Strike account.", price:14.90, priceOld:14.90, format:"Digital", region:"Global", tab:"oro", tabLabel:"Oro", tabLabelEN:"Gold" },
  { id:"bs4", slug:"bs-1100-oro", name:"1.100 de Oro", nameEN:"1,100 Gold", units:1000, bonus:100, badge:"", img:"/blood-strike/oro-1100.webp", description:"1.000 de Oro más 100 de regalo para tu cuenta de Blood Strike.", descriptionEN:"1,000 Gold plus 100 bonus for your Blood Strike account.", price:29.90, priceOld:29.90, format:"Digital", region:"Global", tab:"oro", tabLabel:"Oro", tabLabelEN:"Gold" },
  { id:"bs5", slug:"bs-2260-oro", name:"2.260 de Oro", nameEN:"2,260 Gold", units:2000, bonus:260, badge:"", img:"/blood-strike/oro-2260.webp", description:"2.000 de Oro más 260 de regalo para tu cuenta de Blood Strike.", descriptionEN:"2,000 Gold plus 260 bonus for your Blood Strike account.", price:58.90, priceOld:58.90, format:"Digital", region:"Global", tab:"oro", tabLabel:"Oro", tabLabelEN:"Gold" },
  { id:"bs6", slug:"bs-5800-oro", name:"5.800 de Oro", nameEN:"5,800 Gold", units:5000, bonus:800, badge:"Mejor valor", img:"/blood-strike/oro-5800.webp", description:"5.000 de Oro más 800 de regalo para tu cuenta de Blood Strike.", descriptionEN:"5,000 Gold plus 800 bonus for your Blood Strike account.", price:148.90, priceOld:148.90, format:"Digital", region:"Global", tab:"oro", tabLabel:"Oro", tabLabelEN:"Gold" },
];

export const ALL_BLOOD_STRIKE_PRODUCTS: BloodStrikeProduct[] = [...ORO];
