// Script en línea del <head>: pone el diseño de la oferta (Black Friday…) ANTES de pintar, sin
// parpadeo, con la misma regla que PromoTheme: oferta activa por fechas (o vista previa en
// compilaciones de prueba) y página de un juego en oferta. Fuera de eso no descarga nada.
import { PROMOS, promoGames } from "./promos";

export const PROMO_ATTR = "data-promo";
export const PROMO_LINK_ID = "promo-css";

export function promoCssHref(theme: string, version: string): string {
  return `/promos/${theme}.css?v=${version}`;
}

export function promoBootScript(versions: Record<string, string>): string {
  const cfg = JSON.stringify({
    promos: PROMOS.filter((p) => p.theme).map((p) => ({ id: p.id, theme: p.theme, start: p.start, end: p.end, games: promoGames(p) })),
    preview: process.env.NEXT_PUBLIC_PROMO_PREVIEW === "1",
    versions, attr: PROMO_ATTR, linkId: PROMO_LINK_ID,
  });
  return `(function(c){try{
var path=location.pathname,now=Date.now(),pv=c.preview?new URLSearchParams(location.search).get("oferta"):null;
for(var i=0;i<c.promos.length;i++){var p=c.promos[i];
if(!(p.id===pv||(now>=p.start&&now<p.end)))continue;
var ok=false;for(var j=0;j<p.games.length;j++){var g="/games/"+p.games[j];if(path===g||path.indexOf(g+"/")===0)ok=true}
if(!ok)return;
document.documentElement.setAttribute(c.attr,p.theme);
var l=document.createElement("link");l.id=c.linkId;l.rel="stylesheet";l.href="/promos/"+p.theme+".css?v="+(c.versions[p.theme]||"1");document.head.appendChild(l);return}
}catch(e){}})(${cfg});`;
}
