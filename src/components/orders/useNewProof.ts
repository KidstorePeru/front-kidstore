"use client";
import { useRef, useState } from "react";
import { prepareProof, proofProblem, type ProofProblem } from "@/lib/paymentProof";
import type { Outbox } from "./chat/useOutbox";

function why(p: ProofProblem, EN: boolean): string {
  if (p === "pdf") return EN ? "That file is a PDF. Open it, take a screenshot of it and send that image." : "Ese archivo es un PDF. Ábrelo, hazle una captura de pantalla y envía esa imagen.";
  if (p === "too-big") return EN ? "The image is too heavy. Take a screenshot of it and send that one." : "La imagen pesa demasiado. Hazle una captura de pantalla y envía esa.";
  if (p === "too-small") return EN ? "That image is too small to read. Send the full screenshot of your payment." : "Esa imagen es muy pequeña y no se podrá leer. Envía la captura completa de tu pago.";
  if (p === "blank") return EN ? "Your screenshot came out blank or cut off and can't be read. Take a new one of your payment, wait a few seconds and send it." : "Tu captura salió en blanco o cortada y no se lee. Haz otra captura de tu pago, espera unos segundos y envíala.";
  return EN ? "We couldn't open that file. Send a screenshot of your payment (JPG or PNG)." : "No pudimos abrir ese archivo. Envía una captura de pantalla de tu pago (JPG o PNG).";
}

/**
 * «Enviar otra captura» de la tarjeta: la foto sale apenas la elige, sin pasar por la caja del chat. Usa la misma bandeja
 * de salida (así reintentar no la duplica) y dice en qué va.
 */
export function useNewProof(out: Outbox, after: number, EN: boolean) {
  const [id, setId] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");
  const lock = useRef(false);
  const item = out.pending.find((i) => i.clientId === id);
  const failed = item?.state === "failed" ? item : undefined;
  const busy = reading || (!!item && !failed);

  async function take(file: File) {
    if (busy || lock.current) return;
    lock.current = true;
    setProblem(""); setReading(true);
    try {
      const image = await prepareProof(file, { payment: true });
      if (failed) out.discard(failed.clientId); // la nueva reemplaza a la que no salió
      setId(out.send([{ image }], after)[0]);
    } catch (e) {
      setProblem(why(proofProblem(e), EN));
    } finally {
      lock.current = false;
      setReading(false);
    }
  }
  return {
    take, busy,
    error: problem || (failed && (failed.error ?? (EN ? "It wasn't sent. Check your connection." : "No se envió. Revisa tu conexión."))) || "",
    /** No salió: se reintenta con la misma foto. */
    failed: !problem && failed ? { preview: failed.preview, retry: () => out.retry(failed.clientId) } : null,
  };
}
export type NewProof = ReturnType<typeof useNewProof>;
