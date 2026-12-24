"use client";
// Falla de lo que envuelve a toda la web (contextos, layout): reemplaza el documento entero, por eso trae su propio <html>.
import { useEffect } from "react";
import "./globals.css";
import ErrorScreen from "@/components/layout/ErrorScreen";
import { applyTheme } from "@/lib/theme";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { applyTheme(); }, []);
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <title>KidStore — Algo salió mal</title>
        <ErrorScreen retry={retry} />
      </body>
    </html>
  );
}
