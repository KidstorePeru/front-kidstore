"use client";
// Pantalla de «algo salió mal» (app/error.tsx y app/global-error.tsx). No usa ningún contexto ni la cabecera: puede ser
// justo lo que falló.
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Eraser, House, MessageCircle, RotateCw, TriangleAlert } from "lucide-react";
import { whatsappLink } from "@/config/site";
import { clearSavedData } from "@/lib/storageRescue";

const noop = () => () => {};
function readLang() {
  try { return localStorage.getItem("kidstore_lang") === "EN"; } catch { return false; }
}

export default function ErrorScreen({ retry }: { retry: () => void }) {
  const EN = useSyncExternalStore(noop, readLang, () => false);
  const [busy, setBusy] = useState(false);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-page px-4 py-10">
      <Image src="/brand/kidstore-imagotipo.png" alt="KidStore" width={161} height={42} className="mb-6 h-[42px] w-auto" priority />
      <div role="alert" className="panel w-full max-w-[480px] p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-warn-soft text-warn"><TriangleAlert size={24} aria-hidden /></span>
        <h1 className="mt-4 text-2xl font-bold leading-tight text-ink">{EN ? "Something went wrong" : "Algo salió mal"}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {EN ? "This page couldn't load. If you already placed an order, it is safe: this doesn't affect it."
              : "Esta página no pudo cargar. Si ya hiciste un pedido, está a salvo: esto no le afecta."}
        </p>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          <button type="button" onClick={retry} className="btn btn-primary"><RotateCw size={18} aria-hidden /> {EN ? "Try again" : "Reintentar"}</button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- carga la portada desde cero, sin lo que falló */}
          <a href="/" className="btn btn-secondary"><House size={18} aria-hidden /> {EN ? "Go to home" : "Ir al inicio"}</a>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <h2 className="text-[15px] font-semibold text-ink">{EN ? "Still failing?" : "¿Sigue fallando?"}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {EN ? "Clear what this browser saved about the store. You may lose your cart and wishlist, but not your account or your orders."
                : "Limpia lo que este navegador guardó de la tienda. Puedes perder tu carrito y tu lista de deseos, pero no tu cuenta ni tus pedidos."}
          </p>
          <button type="button" disabled={busy} className="btn btn-secondary mt-3 w-full px-2 text-sm"
            onClick={() => { setBusy(true); clearSavedData(); window.location.reload(); }}>
            <Eraser size={18} aria-hidden /> {EN ? "Clear saved data and reload" : "Limpiar datos guardados y recargar"}
          </button>
          <a href={whatsappLink(EN ? "Hi, the website shows an error and I need help." : "Hola, la web me muestra un error y necesito ayuda.")}
            target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-2 w-full text-sm">
            <MessageCircle size={18} aria-hidden /> {EN ? "Message us on WhatsApp" : "Escríbenos por WhatsApp"}
          </a>
        </div>
      </div>
    </main>
  );
}
