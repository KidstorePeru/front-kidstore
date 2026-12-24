/** Mensaje del equipo con sus enlaces para tocar: lo usan el chat del cliente y el del panel. Nunca con lo que escribe el cliente.
 *  `track`: a los de kidstoreperu.net les añade de dónde viene (para sus estadísticas); se ve siempre el enlace limpio.
 *  `linkClass`: el color, según el fondo del mensaje. */
export default function TeamText({ text, track = false, linkClass = "text-primary" }: { text: string; track?: boolean; linkClass?: string }) {
  const parts = text.split(/(https?:\/\/[^\s<>"]+|\bkidstoreperu\.net\/[a-z]+)/g);
  return <>{parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const [, url, tail] = part.match(/^(.*?)([.,;:!?)\]]*)$/) ?? [part, part, ""];
    // Nuestra otra web, también como se escribía antes («kidstoreperu.net/store» o con «?utm_source=chat»).
    const page = /^(?:https:\/\/www\.)?kidstoreperu\.net\/([a-z]+)(?:\?utm_source=chat)?$/.exec(url)?.[1];
    const href = page ? `https://www.kidstoreperu.net/${page}` : url;
    return <span key={i}><a href={page && track ? `${href}?utm_source=chat` : href} target="_blank" rel="noopener noreferrer nofollow"
      className={`py-1 font-semibold underline underline-offset-2 [overflow-wrap:anywhere] ${linkClass}`}>{page ? <>https://www.<wbr />kidstoreperu.net/{page}</> : url}</a>{tail}</span>;
  })}</>;
}
