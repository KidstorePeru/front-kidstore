// src/data/brawlstars.ts
// Se carga entrando a la cuenta del cliente con su Supercell ID: el correo y un código que le llega en ese momento (no hay
// contraseña). Ver lib/paymentProof.ts → codeLogin.

export interface BrawlStarsProduct {
  id:            string;
  slug:          string;
  name:          string;
  nameEN:        string;
  /** Gemas que recibe (los pases no llevan). */
  units?:        number;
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

export const GEMAS_BRAWL: BrawlStarsProduct[] = [
  { id:"br1", slug:"brawl-30-gemas", name:"30 Gemas", nameEN:"30 Gems", units:30, badge:"", img:"/brawl-stars/30-gemas.webp", description:"30 Gemas para tu cuenta de Brawl Stars.", descriptionEN:"30 Gems for your Brawl Stars account.", price:5.90, priceOld:5.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"br2", slug:"brawl-80-gemas", name:"80 Gemas", nameEN:"80 Gems", units:80, badge:"", img:"/brawl-stars/80-gemas.webp", description:"80 Gemas para tu cuenta de Brawl Stars.", descriptionEN:"80 Gems for your Brawl Stars account.", price:12.90, priceOld:12.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"br3", slug:"brawl-170-gemas", name:"170 Gemas", nameEN:"170 Gems", units:170, badge:"", img:"/brawl-stars/170-gemas.webp", description:"170 Gemas para tu cuenta de Brawl Stars.", descriptionEN:"170 Gems for your Brawl Stars account.", price:22.90, priceOld:22.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"br4", slug:"brawl-360-gemas", name:"360 Gemas", nameEN:"360 Gems", units:360, badge:"", img:"/brawl-stars/360-gemas.webp", description:"360 Gemas para tu cuenta de Brawl Stars.", descriptionEN:"360 Gems for your Brawl Stars account.", price:42.90, priceOld:42.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"br5", slug:"brawl-950-gemas", name:"950 Gemas", nameEN:"950 Gems", units:950, badge:"", img:"/brawl-stars/950-gemas.webp", description:"950 Gemas para tu cuenta de Brawl Stars.", descriptionEN:"950 Gems for your Brawl Stars account.", price:105.90, priceOld:105.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
  { id:"br6", slug:"brawl-2000-gemas", name:"2.000 Gemas", nameEN:"2,000 Gems", units:2000, badge:"Mejor valor", img:"/brawl-stars/2000-gemas.webp", description:"2.000 Gemas para tu cuenta de Brawl Stars.", descriptionEN:"2,000 Gems for your Brawl Stars account.", price:214.90, priceOld:214.90, format:"Digital", region:"Global", tab:"gemas", tabLabel:"Gemas", tabLabelEN:"Gems" },
];

export const PASES_BRAWL: BrawlStarsProduct[] = [
  { id:"brp1", slug:"brawl-pass", name:"Brawl Pass", nameEN:"Brawl Pass", badge:"", img:"/brawl-stars/brawl-pass.webp", description:"Brawl Pass de la temporada actual para tu cuenta de Brawl Stars.", descriptionEN:"Current season Brawl Pass for your Brawl Stars account.", price:21.90, priceOld:21.90, format:"Digital", region:"Global", tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes" },
  { id:"brp2", slug:"brawl-pass-plus", name:"Brawl Pass Plus", nameEN:"Brawl Pass Plus", badge:"", img:"/brawl-stars/brawl-pass-plus.webp", description:"Brawl Pass Plus de la temporada actual para tu cuenta de Brawl Stars.", descriptionEN:"Current season Brawl Pass Plus for your Brawl Stars account.", price:29.90, priceOld:29.90, format:"Digital", region:"Global", tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes" },
  { id:"brp3", slug:"brawl-cup-pro-pass", name:"Brawl Cup - Pro Pass", nameEN:"Brawl Cup - Pro Pass", badge:"", img:"/brawl-stars/pro-pass.webp", description:"Brawl Cup - Pro Pass de la temporada actual para tu cuenta de Brawl Stars.", descriptionEN:"Current season Brawl Cup - Pro Pass for your Brawl Stars account.", price:59.90, priceOld:59.90, format:"Digital", region:"Global", tab:"pases", tabLabel:"Pases", tabLabelEN:"Passes" },
];

export const ALL_BRAWL_STARS_PRODUCTS: BrawlStarsProduct[] = [...GEMAS_BRAWL, ...PASES_BRAWL];
