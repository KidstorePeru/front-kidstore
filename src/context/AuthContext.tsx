"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { api, getToken, setToken } from "@/lib/api";
import { usePreferences } from "@/context/PreferencesContext";
import { setUnreadMessages } from "@/lib/unread";

export interface User {
  id:        string | number;
  username:  string;
  email:     string;
  fullName?: string;
  avatar?:   string;
  phone?:    string;
  createdAt?: string;
}

/** Para qué se pide un código por correo. */
export type CodePurpose = "register" | "reset" | "email-change";

/** Fallo de una llamada de la cuenta: `status` 0 = sin conexión; `code` = motivo que da el servidor. */
export class AuthError extends Error {
  constructor(message: string, public status = 0, public code?: string) { super(message); }
}
export const failOf = (e: unknown) => (e instanceof AuthError ? e : new AuthError(e instanceof Error ? e.message : ""));

interface AuthContextType {
  user:           User | null;
  /** Solo mientras se lee la sesión guardada al abrir la página (cada formulario lleva su propio «cargando»). */
  loading:        boolean;
  /** La sesión se cerró sola (caducó o cambió la contraseña en otro aparato): la ventana de acceso lo explica. */
  expired:        boolean;
  login:          (identifier: string, password: string) => Promise<void>;
  register:       (username: string, email: string, password: string, fullName?: string) => Promise<void>;
  logout:         () => void;
  checkAvailability: (username: string, email: string) => Promise<{ usernameTaken: boolean; emailTaken: boolean }>;
  requestEmailCode: (email: string, purpose: CodePurpose, username?: string) => Promise<void>;
  /** Devuelve `verifyToken`: el secreto de un solo uso que prueba que ESTE navegador superó el código
   *  (el registro, el cambio de correo y el restablecimiento lo exigen). */
  verifyCode:     (email: string, code: string, purpose: CodePurpose) => Promise<{ verifyToken: string }>;
  /** ¿Este correo ya superó su código hace poco? Entonces no se vuelve a pedir (cada código sirve una sola vez). */
  isVerified:     (email: string, purpose: CodePurpose) => boolean;
  updateProfile:  (data: Partial<User> & { newEmail?: string; currentPassword?: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** El servidor dijo que la sesión ya no vale (401): cierra la sesión y lo recuerda para explicarlo. */
  expireSession:  () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const SESSION_KEY = "kidstore_session";

// La foto de perfil se guarda aparte, por cuenta y solo en este dispositivo: así no se pierde al
// cerrar sesión y la sesión guardada queda liviana.
const avatarKey = (id: User["id"]) => `kidstore_avatar_${id}`;
function withAvatar(user: User): User {
  try {
    const a = localStorage.getItem(avatarKey(user.id));
    return a ? { ...user, avatar: a } : user;
  } catch { return user; }
}

function getSession(): User | null {
  try {
    const u = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as User | null;
    if (!u) return null;
    // Sesiones antiguas con la foto dentro: se pasa a su propia clave.
    if (u.avatar && !localStorage.getItem(avatarKey(u.id))) {
      try { localStorage.setItem(avatarKey(u.id), u.avatar); } catch { /* sin espacio */ }
    }
    return withAvatar(u);
  } catch { return null; }
}
function saveSession(user: User | null) {
  if (!user) { localStorage.removeItem(SESSION_KEY); return; }
  const { avatar, ...rest } = user;
  void avatar;
  localStorage.setItem(SESSION_KEY, JSON.stringify(rest));
}
function saveAvatar(id: User["id"], avatar: string | undefined) {
  try {
    if (avatar) localStorage.setItem(avatarKey(id), avatar);
    else localStorage.removeItem(avatarKey(id));
  } catch { /* sin espacio: la foto queda solo en esta visita */ }
}

// Respuesta de login / registro: el usuario y el token de sesión firmado por el backend.
type SessionResponse = { success: boolean; user: User; token?: string };

// El servidor guarda la verificación 15 min; un minuto menos para no llegar tarde.
const VERIFIED_MS = 14 * 60_000;
const verifiedKey = (email: string, purpose: CodePurpose) => `${purpose}:${email.trim().toLowerCase()}`;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const { lang } = usePreferences();
  // Correos verificados en esta pestaña → su token de un solo uso (solo en memoria).
  const verifiedRef = useRef(new Map<string, { token: string; at: number }>());
  const verifiedToken = (email: string, purpose: CodePurpose) => {
    const v = verifiedRef.current.get(verifiedKey(email, purpose));
    return v && Date.now() - v.at < VERIFIED_MS ? v.token : undefined;
  };

  // Restaura la sesión al cargar. Las sesiones de antes del token (sin él) ya no sirven para
  // las rutas privadas del backend: se cierran y el usuario vuelve a iniciar sesión.
  useEffect(() => {
    const saved = getSession();
    if (saved && getToken()) {
      // Se lee al montar (localStorage no existe en el servidor): un valor inicial distinto rompería la hidratación.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(saved);
    } else if (saved) {
      saveSession(null);
      setExpired(true);
    }
    setLoading(false);
  }, []);

  function startSession(res: SessionResponse) {
    setToken(res.token ?? null);
    const u = withAvatar(res.user);
    setUser(u);
    saveSession(u);
    setExpired(false);
  }

  // ── Cerrar sesión ── Estables (useCallback): se usan en dependencias de efectos.
  const closeSession = useCallback((byItself: boolean) => {
    setUser(null);
    saveSession(null);
    setToken(null);
    setExpired(byItself);
    setUnreadMessages(0);
  }, []);
  const logout = useCallback(() => closeSession(false), [closeSession]);
  const expireSession = useCallback(() => closeSession(true), [closeSession]);
  // Sesión caducada o cerrada desde otro dispositivo (el backend responde 401).
  function sessionGone(): never {
    expireSession();
    throw new AuthError(lang === "EN" ? "Your session expired. Sign in again." : "Tu sesión venció, entra de nuevo.", 401);
  }

  // ── Login ──
  async function login(identifier: string, password: string) {
    const { data, error, status, code } = await api<SessionResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, lang }),
    });
    if (error || !data?.success) throw new AuthError(error ?? "Login failed", status, code);
    startSession(data);
  }

  // ── Register (después de verificar el correo con código) ──
  async function register(username: string, email: string, password: string, fullName?: string) {
    const { data, error, status, code } = await api<SessionResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, email, password, fullName, verifyToken: verifiedToken(email, "register") }),
    });
    if (error || !data?.success) {
      if (status === 403) verifiedRef.current.delete(verifiedKey(email, "register")); // ya se usó: hará falta otro código
      throw new AuthError(error ?? "Registration failed", status, code);
    }
    startSession(data);
  }

  // ── Comprobar si el usuario / correo ya existen (antes de mandar código) ──
  async function checkAvailability(username: string, email: string) {
    const { data, error, status } = await api<{ success: boolean; usernameTaken: boolean; emailTaken: boolean }>(
      "/auth/check-availability",
      { method: "POST", body: JSON.stringify({ username, email }) },
    );
    if (error || !data) throw new AuthError(error ?? "No se pudo comprobar la disponibilidad.", status);
    return { usernameTaken: !!data.usernameTaken, emailTaken: !!data.emailTaken };
  }

  // ── Enviar código de verificación al correo (registro / reset / cambio de correo) ──
  async function requestEmailCode(email: string, purpose: CodePurpose, username?: string) {
    // El nombre solo se usa para saludar en el correo de registro (el backend ignora el resto).
    const { error, status } = await api("/send-verification", {
      method: "POST",
      body: JSON.stringify({ email, ...(purpose === "register" && username ? { username } : {}), lang, purpose }),
    });
    if (error) throw new AuthError(error, status);
    verifiedRef.current.delete(verifiedKey(email, purpose));
  }

  // ── Verify OTP code ──
  async function verifyCode(email: string, code: string, purpose: CodePurpose): Promise<{ verifyToken: string }> {
    const { data, error, status } = await api<{ success: boolean; verifyToken?: string }>("/verify-code", {
      method: "POST",
      body: JSON.stringify({ email, code, lang }),
    });
    if (error || !data?.success) throw new AuthError(error ?? "Invalid code", status);
    const verifyToken = data.verifyToken ?? "";
    verifiedRef.current.set(verifiedKey(email, purpose), { token: verifyToken, at: Date.now() });
    return { verifyToken };
  }
  const isVerified = (email: string, purpose: CodePurpose) => !!verifiedToken(email, purpose);

  // ── Change password ──
  async function changePassword(currentPassword: string, newPassword: string) {
    // El backend identifica al usuario por el token y devuelve uno nuevo (el anterior deja de
    // valer porque lleva la huella de la contraseña vieja).
    const { data, error, status, code } = await api<{ token?: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword, lang }),
    });
    if (status === 401) sessionGone();
    if (error) throw new AuthError(error, status, code);
    if (data?.token) setToken(data.token);
  }

  // ── Update profile ──
  // `avatar` es solo local (no hay columna en el backend). `newEmail` cambia el correo de la cuenta: requiere
  // haber verificado ese correo con un código y la contraseña actual.
  async function updateProfile({ newEmail, currentPassword, ...data }: Partial<User> & { newEmail?: string; currentPassword?: string }) {
    if (!user) return;
    // El backend identifica al usuario por el token de sesión.
    const body: Record<string, unknown> = {};
    if (data.username !== undefined) body.username = data.username;
    if (data.phone    !== undefined) body.phone    = data.phone;
    if (data.fullName !== undefined) body.fullName = data.fullName;
    if (newEmail) {
      body.newEmail = newEmail;
      body.currentPassword = currentPassword;
      body.verifyToken = verifiedToken(newEmail, "email-change");
      body.lang = lang;
    }

    let saved: Partial<User> = {};
    // Si solo se cambia el avatar (local), no llamamos al backend.
    if (Object.keys(body).length > 0) {
      const { data: res, error, status, code } = await api<{ user?: User }>("/auth/update-profile", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      if (status === 401) sessionGone();
      if (error) {
        if (status === 403 && newEmail) verifiedRef.current.delete(verifiedKey(newEmail, "email-change"));
        throw new AuthError(error, status, code);
      }
      saved = res?.user ?? {}; // el backend devuelve el usuario actualizado (incl. el correo nuevo)
    }
    if ("avatar" in data) saveAvatar(user.id, data.avatar);
    const updated = { ...user, ...data, ...saved };
    setUser(updated);
    saveSession(updated);
  }

  return (
    <AuthContext.Provider value={{
      user, loading, expired, login, register, logout, expireSession,
      checkAvailability, requestEmailCode, verifyCode, isVerified, updateProfile, changePassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
