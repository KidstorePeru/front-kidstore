// src/data/wildrift.ts
// Imágenes: public/wildrift/*-v3.webp. Los archivos con el nombre viejo (425-wc.png, 20000-wc.webp…)
// se mantienen con el dibujo nuevo para los carritos, favoritos y pedidos guardados antes del cambio.

export type WRProductType = "wild-cores" | "bundle";

export interface WildRiftProduct {
  id:            string;
  slug:          string;
  name:          string;
  nameEN:        string;
  amount?:       string;
  amountEN?:     string;
  subtitle?:     string;
  subtitleEN?:   string;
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
  productType:   WRProductType;
}

export const WILD_CORES: WildRiftProduct[] = [
  { id:"wc1", name:"425 Wild Cores",    nameEN:"425 Wild Cores",    priceOld:15.90,  price:12.99,  badge:"",           img:"/wildrift/425-wc-v3.webp",    description:"Ideal para desbloquear 1 skin básica o varios accesorios.",             descriptionEN:"Ideal for unlocking 1 basic skin or several accessories.",          slug:"wild-cores-425",   format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc2", name:"1.000 Wild Cores",  nameEN:"1,000 Wild Cores",  priceOld:35.00,  price:26.99,  badge:"Popular",    img:"/wildrift/1000-wc-v3.webp",   description:"El paquete más popular. Alcanza para una skin de calidad media.",       descriptionEN:"The most popular package. Enough for a mid-quality skin.",          slug:"wild-cores-1000",  format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc3", name:"1.850 Wild Cores",  nameEN:"1,850 Wild Cores",  priceOld:63.90,  price:47.99,  badge:"Oferta",     img:"/wildrift/1850-wc-v3.webp",   description:"Perfecto para skins épicas o varios cosméticos de temporada.",         descriptionEN:"Perfect for epic skins or several seasonal cosmetics.",             slug:"wild-cores-1850",  format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc4", name:"3.275 Wild Cores",  nameEN:"3,275 Wild Cores",  priceOld:110.90, price:82.99,  badge:"",           img:"/wildrift/3275-wc-v3.webp",   description:"Para jugadores frecuentes que quieren varios skins de alto nivel.",    descriptionEN:"For frequent players who want several high-tier skins.",            slug:"wild-cores-3275",  format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc5", name:"4.800 Wild Cores",  nameEN:"4,800 Wild Cores",  priceOld:159.99, price:112.99, badge:"",           img:"/wildrift/4800-wc-v3.webp",   description:"Gran cantidad de Wild Cores para múltiples compras en la tienda.",    descriptionEN:"Large amount of Wild Cores for multiple store purchases.",          slug:"wild-cores-4800",  format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc6", name:"10.000 Wild Cores", nameEN:"10,000 Wild Cores", priceOld:314.90, price:219.99, badge:"", img:"/wildrift/10000-wc-v3.webp",  description:"La recarga más grande en una sola entrega. Para coleccionistas y jugadores VIP.", descriptionEN:"The biggest single top-up. For collectors and VIP players.",         slug:"wild-cores-10000", format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc7", name:"20.000 Wild Cores", nameEN:"20,000 Wild Cores", priceOld:389.99, price:389.99, badge:"Nuevo", img:"/wildrift/20000-wc-v3.webp",  description:"Se entrega en 2 recargas de 10.000. Para coleccionistas.", descriptionEN:"Delivered as 2 top-ups of 10,000. For collectors.",         slug:"wild-cores-20000", format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc8", name:"30.000 Wild Cores", nameEN:"30,000 Wild Cores", priceOld:579.99, price:579.99, badge:"Nuevo", img:"/wildrift/30000-wc-v3.webp",  description:"Se entrega en 3 recargas de 10.000. Para coleccionistas.", descriptionEN:"Delivered as 3 top-ups of 10,000. For collectors.",         slug:"wild-cores-30000", format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc9", name:"40.000 Wild Cores", nameEN:"40,000 Wild Cores", priceOld:769.99, price:769.99, badge:"Nuevo", img:"/wildrift/40000-wc-v3.webp",  description:"Se entrega en 4 recargas de 10.000. Para coleccionistas.", descriptionEN:"Delivered as 4 top-ups of 10,000. For collectors.",         slug:"wild-cores-40000", format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
  { id:"wc10", name:"50.000 Wild Cores", nameEN:"50,000 Wild Cores", priceOld:959.99, price:959.99, badge:"Mejor valor", img:"/wildrift/50000-wc-v3.webp",  description:"Se entrega en 5 recargas de 10.000. Para coleccionistas.", descriptionEN:"Delivered as 5 top-ups of 10,000. For collectors.",         slug:"wild-cores-50000", format:"Digital", region:"Latinoamérica", tab:"cores", tabLabel:"Wild Cores", tabLabelEN:"Wild Cores", productType:"wild-cores" },
];

export const BUNDLES: WildRiftProduct[] = [
  { id:"wb1", name:"Regalo de Estelacornio", nameEN:"Stellacorn's Gift", amount:"30 días", amountEN:"30 days", priceOld:15.90,  price:12.99,  badge:"Popular", img:"/wildrift/regalo-de-estelacornio-v3.webp", description:"30 días: regalo al comprarlo, recompensas diarias por entrar, 1 cofre extra por semana que puedes comprar y 10 % de descuento en campeones.", descriptionEN:"30 days: gift on purchase, daily login rewards, 1 extra chest per week you can buy and 10% off champions.",   slug:"regalo-estelacornio", format:"Digital", region:"Latinoamérica", tab:"bundles", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"bundle" },
  { id:"wb2", name:"Bendición Celestial",    nameEN:"Celestial Blessing", amount:"30 días", amountEN:"30 days",  priceOld:110.90, price:82.99,  badge:"",        img:"/wildrift/bendicion-celestial-v3.webp",    description:"30 días: regalo al comprarla, recompensas diarias por entrar, 2 cofres extra por semana que puedes comprar, 10 % de descuento en campeones, 50 % más de experiencia por partida, 10 pruebas de aspectos (ARAM y URF) y adornos mientras dura.", descriptionEN:"30 days: gift on purchase, daily login rewards, 2 extra chests per week you can buy, 10% off champions, 50% more XP per match, 10 skin trials (ARAM and URF) and decorations while it lasts.",  slug:"bendicion-celestial", format:"Digital", region:"Latinoamérica", tab:"bundles", tabLabel:"Paquetes", tabLabelEN:"Bundles", productType:"bundle" },
];

export const ALL_WILDRIFT_PRODUCTS: WildRiftProduct[] = [...WILD_CORES, ...BUNDLES];