"use client";
// Volver a una ficha con «atrás» (p. ej. desde el pago) la deja como estaba: la opción de la dirección elegida y, si la
// página no se ha recargado, lo que ya se había puesto en el paso 2. Lo escrito solo vive en la memoria de la pestaña.
// Quien llega desde «Comprar de nuevo» encuentra los datos de su pedido ya puestos.
import { useEffect, useLayoutEffect, useRef } from "react";
import { cameBack } from "@/lib/backStep";
import { slugInPath } from "@/lib/storeProducts";
import { takeAgain, type AgainData } from "./again";

const kept = new Map<string, unknown>();

export function useKeptChoice<T>(page: string, { items, select, data, restore, fill }: {
  /** Todas las opciones de la página, también las ocultas. */
  items: readonly { slug: string }[];
  select: (slug: string | null) => void;
  data: T; restore: (data: T) => void;
  /** Pone los datos de un pedido anterior (./again.ts). */
  fill: (data: AgainData) => void;
}) {
  const start = useRef({ page, items, select, restore, fill });
  const done = useRef(false);
  // Next vuelve a montar la página con el producto del enlace por el que se llegó; la dirección dice el último que se eligió.
  useLayoutEffect(() => {
    if (done.current) return;
    done.current = true;
    const { page, items, select, restore, fill } = start.current;
    const path = window.location.pathname;
    select(slugInPath(items, path));
    const again = takeAgain(path.split("/").pop());
    if (again) fill(again);
    else if (cameBack() && kept.has(page)) restore(kept.get(page) as T);
  }, []);
  useEffect(() => { kept.set(page, data); });
}
