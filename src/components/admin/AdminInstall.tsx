"use client";
// Instalar el panel en el celular: el botón (Android, PC) o los pasos a mano (iPhone, y Android si el navegador no ofrece nada).
import { useState } from "react";
import { Bell, Compass, Download, EllipsisVertical, Share, SquarePlus, ToggleRight } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import PhoneSteps, { type PhoneStep } from "@/components/ui/PhoneSteps";
import { installNow, iosBrowser, type InstallWay, useInstallWay } from "@/lib/install";

const WHERE = {
  chrome: "Es el cuadrado con una flecha, arriba, a la derecha de la dirección.",
  safari: "Es el cuadrado con una flecha. Si no lo ves, está en el menú de los tres puntos.",
  other: "Es el cuadrado con una flecha, en la barra o en el menú del navegador.",
};
const OPEN: PhoneStep = { icon: <Bell size={20} aria-hidden />, title: "Abre «KS Panel» desde el icono nuevo", text: "Si te pide entrar, entra también ahí. Luego toca «Activar avisos» y «Permitir»." };

export function iosSteps(from: ReturnType<typeof iosBrowser>): PhoneStep[] {
  return [
    ...(from === "app" ? [{ icon: <Compass size={20} aria-hidden />, title: "Abre el panel en Chrome o Safari", text: "Estás dentro de otra app y desde aquí no se puede: copia la dirección y pégala en el navegador." }] : []),
    { icon: <Share size={20} aria-hidden />, title: "Toca «Compartir»", text: WHERE[from === "app" ? "other" : from] },
    { icon: <SquarePlus size={20} aria-hidden />, title: "Elige «Agregar a Inicio»", text: "Baja en la lista y, si no sale, toca «Ver más». En algunos iPhone dice «Añadir a pantalla de inicio»." },
    { icon: <ToggleRight size={20} aria-hidden />, title: "Deja encendido «Abrir como app web»", text: "Si está apagado, no llegan los avisos. (En los iPhone sin actualizar no sale: sigue igual.) Luego toca «Agregar»." },
    OPEN,
  ];
}
const ANDROID: PhoneStep[] = [
  { icon: <EllipsisVertical size={20} aria-hidden />, title: "Toca los tres puntos", text: "Es el menú de Chrome, arriba a la derecha." },
  { icon: <Download size={20} aria-hidden />, title: "Elige «Instalar»", text: "Está dentro de «Instalar y crear acceso directo». En otras versiones dice «Instalar aplicación» o «Agregar a la pantalla principal»." },
  { ...OPEN, text: "Si aún no tienes los avisos, toca «Activar avisos» y «Permitir»." },
];

export function InstallGuide({ open, onClose, way }: { open: boolean; onClose: () => void; way: InstallWay }) {
  const ios = way === "ios";
  return (
    <Dialog open={open} onClose={onClose} variant="sheet" width={440} closeOnBack title={`Instala el panel en tu ${ios ? "iPhone" : "celular"}`}
      footer={<button type="button" onClick={onClose} className="btn btn-primary w-full">Entendido</button>}>
      {open && (
        <>
          <p className="mb-5 text-sm leading-relaxed text-muted">
            {ios ? "El iPhone solo deja que te lleguen avisos si el panel está en tu pantalla de inicio. Se hace una sola vez:" : "Se abre como una app, sin la barra del navegador. Se hace una sola vez:"}
          </p>
          <PhoneSteps steps={ios ? iosSteps(iosBrowser()) : ANDROID} />
          {ios && <p className="mt-5 rounded-xl bg-sunken p-3 text-[13px] leading-relaxed text-muted">Necesitas iOS 16.4 o más nuevo.</p>}
        </>
      )}
    </Dialog>
  );
}

export interface Install { way: InstallWay; start: () => void; guide: boolean; close: () => void }
export function useInstall(): Install {
  const way = useInstallWay(), [guide, setGuide] = useState(false);
  return { way, guide, close: () => setGuide(false), start: () => { if (way === "prompt") void installNow(); else setGuide(true); } };
}
