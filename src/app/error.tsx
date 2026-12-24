"use client";
// Falla de una página: el resto de la web (y lo guardado) sigue igual.
import ErrorScreen from "@/components/layout/ErrorScreen";

export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return <ErrorScreen retry={retry} />;
}
