"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { timeoutSignal } from "@/lib/timeoutSignal";

// El acceso se valida en el servidor (/api/admin-login), que devuelve una cookie httpOnly firmada: es la que de verdad
// autoriza. Lo que se guarda en localStorage es solo para pintar el panel al instante.

interface AdminUser {
  email: string;
  name:  string;
  role:  "owner" | "collaborator";
}

/** Por qué no se pudo entrar. `code`: TOTP_REQUIRED (falta el código de 6 cifras), TOTP_WRONG, LOCKED (con `retryAfter`)… */
export class AdminLoginError extends Error {
  constructor(message: string, readonly code = "", readonly retryAfter = 0) { super(message); }
}

interface AdminAuthContextType {
  admin:       AdminUser | null;
  loading:     boolean;
  loginAdmin:  (email: string, password: string, step2?: { code: string; remember: boolean }) => Promise<void>;
  logoutAdmin: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType | null>(null);

const ADMIN_SESSION_KEY = "kidstore_admin_session";
const save = (admin: AdminUser | null) => {
  try { if (admin) localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(admin)); else localStorage.removeItem(ADMIN_SESSION_KEY); } catch { /* sin almacenamiento */ }
};

/** Correo con el que se entró la última vez en este equipo (para no volver a escribirlo). */
export function lastAdminEmail(): string {
  try { return String(JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY) || "null")?.email ?? ""); } catch { return ""; }
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin,   setAdmin]   = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const ready = (a: AdminUser | null) => { if (alive) { setAdmin(a); setLoading(false); } };
    let saved: AdminUser | null = null;
    try { saved = JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY) || "null"); } catch { /* sin almacenamiento o dañado */ }
    if (saved || window.location.pathname.startsWith("/admin/login")) { ready(saved); return; }
    // La cookie vale (si no, el servidor no habría entregado esta página) pero el navegador olvidó quién es: se pregunta.
    fetch("/api/admin-security", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j?.admin) save(j.admin); ready(j?.admin ?? null); })
      .catch(() => ready(null));
    return () => { alive = false; };
  }, []);

  const loginAdmin = useCallback<AdminAuthContextType["loginAdmin"]>(async (email, password, step2) => {
    let res: Response;
    try {
      res = await fetch("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, ...step2 }),
        signal: timeoutSignal(20_000),
      });
    } catch {
      throw new AdminLoginError("No se pudo conectar con el servidor. Revisa tu internet e inténtalo de nuevo.", "OFFLINE");
    }
    const data = await res.json().catch(() => ({})) as { success?: boolean; admin?: AdminUser; error?: string; code?: string; retryAfter?: number };
    if (!res.ok || !data.success || !data.admin) {
      throw new AdminLoginError(data.error || `No se pudo entrar (error ${res.status}). Inténtalo de nuevo en un momento.`, data.code, data.retryAfter);
    }
    save(data.admin);
    setAdmin(data.admin);
  }, []);

  const logoutAdmin = useCallback(async () => {
    save(null);
    setAdmin(null);
    // keepalive: se cierra en el servidor aunque la página cambie en ese momento.
    await fetch("/api/admin-logout", { method: "POST", keepalive: true }).catch(() => {});
  }, []);

  const value = useMemo(() => ({ admin, loading, loginAdmin, logoutAdmin }), [admin, loading, loginAdmin, logoutAdmin]);
  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used within AdminAuthProvider");
  return ctx;
}
