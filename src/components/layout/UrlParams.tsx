"use client";
import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";

function Reader({ onRead }: { onRead: (query: string) => void }) {
  const query = useSearchParams().toString();
  useEffect(() => { onRead(query); }, [query, onRead]);
  return null;
}

/**
 * Avisa de los parámetros de la dirección (?cat=…&q=…) sin dejar la página fuera del HTML del servidor: useSearchParams
 * obliga a esperar al navegador a todo lo que tenga alrededor, y aquí alrededor no hay nada.
 */
export default function UrlParams({ onRead }: { onRead: (query: string) => void }) {
  return <Suspense fallback={null}><Reader onRead={onRead} /></Suspense>;
}
