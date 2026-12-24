// Script en línea del <head>: pone el tema y el idioma guardados ANTES de pintar, para que la página no parpadee en
// blanco. Misma regla que lib/theme.ts (si cambias una, cambia la otra).
export const themeBootScript = `(function(){var d=document.documentElement,t="light";try{
var a=location.pathname.indexOf("/admin")===0,p,l;
try{p=localStorage.getItem(a?"kidstore_admin_theme":"kidstore_theme");l=localStorage.getItem("kidstore_lang")}catch(e){}
if(p!=="light"&&p!=="dark"&&p!=="auto")p=a?"dark":"auto";
t=p==="auto"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;
if(!a&&l==="EN")d.lang="en"}catch(e){}
d.setAttribute("data-theme",t);
function bar(){document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.content=t==="dark"?"#10121C":"#F6F7FB"})}
bar();document.addEventListener("DOMContentLoaded",bar)})()`;
