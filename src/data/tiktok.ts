// src/data/tiktok.ts
// Monedas para una cuenta de TikTok de Perú. Cómo se entregan (el cliente aprueba un QR desde su app): lib/tiktok.ts.
// Sin precio anterior: priceOld = price, porque nunca costaron más.
// Los paquetes a la venta están también en el back (lib/tiktok.js, TIKTOK_PRODUCTS). Cuanto más grande, menos cuesta cada moneda:
// así nunca conviene juntar varios pequeños (lo revisa tests/tiktokTienda.test.mjs).

export interface TiktokProduct {
  id:            string;
  slug:          string;
  name:          string;
  nameEN:        string;
  units:         number;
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

export const MONEDAS: TiktokProduct[] = [
  { id:"tt1", slug:"tiktok-350-monedas", name:"350 Monedas", nameEN:"350 Coins", units:350, badge:"", img:"/tiktok/monedas-350.webp", description:"350 Monedas para tu cuenta de TikTok.", descriptionEN:"350 Coins for your TikTok account.", price:16.90, priceOld:16.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt2", slug:"tiktok-500-monedas", name:"500 Monedas", nameEN:"500 Coins", units:500, badge:"", img:"/tiktok/monedas-500.webp", description:"500 Monedas para tu cuenta de TikTok.", descriptionEN:"500 Coins for your TikTok account.", price:23.90, priceOld:23.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt3", slug:"tiktok-1000-monedas", name:"1.000 Monedas", nameEN:"1,000 Coins", units:1000, badge:"", img:"/tiktok/monedas-1000.webp", description:"1.000 Monedas para tu cuenta de TikTok.", descriptionEN:"1,000 Coins for your TikTok account.", price:45.90, priceOld:45.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt4", slug:"tiktok-2000-monedas", name:"2.000 Monedas", nameEN:"2,000 Coins", units:2000, badge:"", img:"/tiktok/monedas-2000.webp", description:"2.000 Monedas para tu cuenta de TikTok.", descriptionEN:"2,000 Coins for your TikTok account.", price:90.90, priceOld:90.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt5", slug:"tiktok-3000-monedas", name:"3.000 Monedas", nameEN:"3,000 Coins", units:3000, badge:"", img:"/tiktok/monedas-3000.webp", description:"3.000 Monedas para tu cuenta de TikTok.", descriptionEN:"3,000 Coins for your TikTok account.", price:135.90, priceOld:135.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt6", slug:"tiktok-4000-monedas", name:"4.000 Monedas", nameEN:"4,000 Coins", units:4000, badge:"", img:"/tiktok/monedas-4000.webp", description:"4.000 Monedas para tu cuenta de TikTok.", descriptionEN:"4,000 Coins for your TikTok account.", price:180.90, priceOld:180.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt7", slug:"tiktok-5000-monedas", name:"5.000 Monedas", nameEN:"5,000 Coins", units:5000, badge:"", img:"/tiktok/monedas-5000.webp", description:"5.000 Monedas para tu cuenta de TikTok.", descriptionEN:"5,000 Coins for your TikTok account.", price:225.90, priceOld:225.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt8", slug:"tiktok-10000-monedas", name:"10.000 Monedas", nameEN:"10,000 Coins", units:10000, badge:"", img:"/tiktok/monedas-10000.webp", description:"10.000 Monedas para tu cuenta de TikTok.", descriptionEN:"10,000 Coins for your TikTok account.", price:449.90, priceOld:449.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt9", slug:"tiktok-20000-monedas", name:"20.000 Monedas", nameEN:"20,000 Coins", units:20000, badge:"", img:"/tiktok/monedas-20000.webp", description:"20.000 Monedas para tu cuenta de TikTok.", descriptionEN:"20,000 Coins for your TikTok account.", price:897.90, priceOld:897.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
  { id:"tt10", slug:"tiktok-30000-monedas", name:"30.000 Monedas", nameEN:"30,000 Coins", units:30000, badge:"", img:"/tiktok/monedas-30000.webp", description:"30.000 Monedas para tu cuenta de TikTok.", descriptionEN:"30,000 Coins for your TikTok account.", price:1345.90, priceOld:1345.90, format:"Digital", region:"Perú", tab:"monedas", tabLabel:"Monedas", tabLabelEN:"Coins" },
];

export const ALL_TIKTOK_PRODUCTS: TiktokProduct[] = [...MONEDAS];
