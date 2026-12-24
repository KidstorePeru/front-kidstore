"use client";
// Ventana de acceso de toda la web. useAuthModal().openModal("login" | "register" | "forgot") la abre encima de la página
// en la que está el cliente, así al entrar sigue justo ahí.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";
import Dialog from "@/components/ui/Dialog";
import { usePreferences } from "@/context/PreferencesContext";

export type ModalView = "login" | "register" | "forgot" | null;

interface AuthModalCtxType {
  /** `on`: espera a estar en esa ruta para abrirse (la usan /login, /register y /forgot-password). */
  openModal:  (view?: ModalView, on?: string) => void;
  closeModal: () => void;
  view:       ModalView;
}

const AuthModalCtx = createContext<AuthModalCtxType>({ openModal: () => {}, closeModal: () => {}, view: null });

export const useAuthModal = () => useContext(AuthModalCtx);

// Los formularios se descargan la primera vez que se abre la ventana, no con cada página.
const AuthPanels = dynamic(() => import("./AuthPanels"), {
  ssr: false,
  loading: () => <div className="flex h-dvh items-center justify-center sm:h-[420px]"><Loader2 size={28} className="animate-spin text-primary" aria-label="…" /></div>,
});

const TITLES = {
  login:    { es: "Iniciar sesión",       en: "Sign in" },
  register: { es: "Crear cuenta",         en: "Create account" },
  forgot:   { es: "Recuperar contraseña", en: "Reset password" },
};

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ view: ModalView; on?: string }>({ view: null });
  const pathname = usePathname();
  const { lang } = usePreferences();
  // Ya llegó a la página que esperaba: desde aquí es una ventana normal.
  if (state.on && state.on === pathname) setState({ view: state.view });
  const view = state.on ? null : state.view;

  const openModal  = useCallback((v: ModalView = "login", on?: string) => setState({ view: v, on }), []);
  const closeModal = useCallback(() => setState({ view: null }), []);
  const value = useMemo(() => ({ openModal, closeModal, view }), [openModal, closeModal, view]);

  return (
    <AuthModalCtx.Provider value={value}>
      {children}
      <div className="contents [--ks-width:480px] lg:[--ks-width:880px]">
        <Dialog open={!!view} onClose={closeModal} variant="sheet" header={null} bodyClassName="" keepOnOutside={view !== "login"} closeOnBack
          title={view ? TITLES[view][lang === "EN" ? "en" : "es"] : ""}>
          {view && <AuthPanels view={view} onView={openModal} onClose={closeModal} />}
        </Dialog>
      </div>
    </AuthModalCtx.Provider>
  );
}
