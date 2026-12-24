"use client";
import { createContext, type ReactNode, useContext, useState } from "react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";

const FullChat = createContext<readonly [boolean, (full: boolean) => void]>([false, () => {}]);
/** ¿El chat ocupa toda la pantalla? (celular) */
export const useFullChatState = () => useContext(FullChat);

/**
 * Cabecera, contenido y pie de «Mi pedido». Va fuera del <Suspense> de la página para que salga ya dibujado del servidor y
 * no se monte dos veces. Con el chat a pantalla completa lo demás no se puede tocar ni leer con el lector de pantalla.
 */
export default function OrderShell({ children }: { children: ReactNode }) {
  const state = useState(false);
  return (
    <FullChat value={state}>
      <div className="contents" inert={state[0]}><Navbar /></div>
      <main className="min-h-[75vh] bg-page px-4 py-4 lg:px-6 lg:py-5">{children}</main>
      <div className="contents" inert={state[0]}><Footer /></div>
    </FullChat>
  );
}
