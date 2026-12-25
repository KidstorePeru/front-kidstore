import { Fragment } from "react";
import { type ChatToken, chatTokens } from "@/lib/chatFormat";

const LINK = /(https?:\/\/[^\s<>"]+|\bkidstoreperu\.net\/[a-z]+)/g;
/** Nuestra otra web, también como se escribía antes («kidstoreperu.net/store» o con «?utm_source=chat»). */
const NET = /^(?:https:\/\/www\.)?kidstoreperu\.net\/([a-z]+)(?:\?utm_source=chat)?$/;
/** El emoji va con la palabra de antes: «la captura 📸» no lo deja solo en la línea siguiente. */
const glue = (s: string) => s.replace(/ (?=\p{Extended_Pictographic})/gu, "\u00A0");
const OURS = /^https:\/\/(?:www\.)?kidstoreperu\.(?:net|com)(?:[/?#]|$)/;

/** Mensaje del equipo (el chat del cliente y el del panel): *negrita*, _cursiva_, enlaces para tocar y, entre párrafos, un
 *  espacio pequeño en vez de una línea vacía. Nunca con lo que escribe el cliente.
 *  `auto`: es automático. Lleva datos del cliente (su usuario, el enlace de su servidor): solo se tocan enlaces nuestros.
 *  `fmt`: se escribió con formato; los de antes van tal cual (un usuario «_Ana_» perdería sus guiones).
 *  `ownLinks`: solo enlaces nuestros, en cualquier mensaje. `track`: a los de kidstoreperu.net les añade de dónde viene (para
 *  sus estadísticas); se ve siempre el enlace limpio. `linkClass`: su color, según el fondo. `flat`: plegado, en líneas
 *  seguidas y sin enlaces. */
export default function TeamText({ text, auto = false, fmt = true, ownLinks = auto, track = false, linkClass = "text-primary", flat = false }: {
  text: string; auto?: boolean; fmt?: boolean; ownLinks?: boolean; track?: boolean; linkClass?: string; flat?: boolean;
}) {
  const links = (s: string) => flat ? glue(s) : s.split(LINK).map((part, i) => {
    if (i % 2 === 0) return glue(part);
    const [, url, tail] = part.match(/^(.*?)([.,;:!?)\]]*)$/) ?? [part, part, ""];
    const page = NET.exec(url)?.[1];
    const href = page ? `https://www.kidstoreperu.net/${page}` : url;
    if (ownLinks && !OURS.test(href)) return part;
    return <span key={i}><a href={page && track ? `${href}?utm_source=chat` : href} target="_blank" rel="noopener noreferrer nofollow"
      className={`py-1 font-semibold underline underline-offset-2 [overflow-wrap:anywhere] ${linkClass}`}>{page ? <>https://www.<wbr />kidstoreperu.net/{page}</> : url}</a>{tail}</span>;
  });
  const line = (s: string) => (fmt ? chatTokens(s, auto) : [{ t: s } as ChatToken]).map(({ t, b, i }, n) => {
    const said = i ? <em>{links(t)}</em> : links(t);
    return b ? <strong key={n} className="font-bold">{said}</strong> : <Fragment key={n}>{said}</Fragment>;
  });
  if (flat) return <span className="whitespace-pre-line">{line(text.replace(/\n{2,}/g, "\n"))}</span>;
  return <>{text.split(/\n{2,}/).map((p, n) => <span key={n} className={`block whitespace-pre-wrap ${n ? "mt-1.5" : ""}`}>{line(p)}</span>)}</>;
}
