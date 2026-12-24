"use client";
// Volver a una ficha con «atrás» (p. ej. desde el pago) la deja como estaba: la opción de la dirección elegida y, si la
// página no se ha recargado, lo que ya se había puesto en el paso 2. Lo escrito solo vive en la memoria de la pestaña.
import { useEffect, useLayoutEffect, useRef } from "react";
import { cameBack } from "@/lib/backStep";

const kept = new Map<string, unknown>();

export function useKeptChoice<T>(page: string, { items, select, data, restore }: {
  /** Todas las opciones de la página, también las ocultas. */
  items: readonly { slug: string }[];
  select: (slug: string | null) => void;
  data: T; restore: (data: T) => void;
}) {
  const start = useRef({ page, items, select, restore });
  const done = useRef(false);
  // Next vuelve a montar la página con el producto del enlace por el que se llegó; la dirección dice el último que se eligió.
  useLayoutEffect(() => {
    if (done.current) return;
    done.current = true;
    const { page, items, select, restore } = start.current;
    const last = window.location.pathname.split("/").pop();
    select(items.find((i) => i.slug === last)?.slug ?? null);
    if (cameBack() && kept.has(page)) restore(kept.get(page) as T);
  }, []);
  useEffect(() => { kept.set(page, data); });
}
