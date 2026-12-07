"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { api, getToken, setToken } from "@/lib/api";
import { usePreferences } from "@/context/PreferencesContext";

export interface User {
  id:        string | number;
  username:  string;
  email:     string;
  fullName?: string;
  avatar?:   string;
  phone?:    string;
  createdAt?: string;
}

interface AuthContextType {
  user:           User | null;
  loading:        boolean;
  login:          (identifier: string, password: string) => Promise<void>;
  register:       (username: string, email: string, password: string, fullName?: string) => Promise<void>;
  logout:         () => void;
  checkAvailability: (username: string, email: string) => Promise<{ usernameTaken: boolean; emailTaken: boolean }>;
  requestEmailCode: (email: string, username?: string, lang?: string, purpose?: "register" | "reset" | "email-change") => Promise<void>;
  forgotPassword: (email: string) => Promise<void>;
  /** Devuelve también `verifyToken`: el secreto de un solo uso que prueba que ESTE navegador superó
   *  el código (el registro, el cambio de correo y el restablecimiento lo exigen). */
  verifyCode:     (email: string, code: string) => Promise<{ username: string; verifyToken: string }>;
  updateProfile:  (data: Partial<User> & { newEmail?: string }) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { lang: prefLang } = usePreferences();
  // Correos verificados en esta pestaña → su token de un solo uso (solo en memoria).
  const verifiedRef = useRef(new Map<string, string>());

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
    }
    setLoading(false);
  }, []);

  function startSession(res: SessionResponse) {
    setToken(res.token ?? null);
    const u = withAvatar(res.user);
    setUser(u);
    saveSession(u);
  }

  // Sesión caducada o cerrada desde otro dispositivo (el backend responde 401).
  function expireSession(): never {
    logout();
    throw new Error("Tu sesión expiró. Vuelve a iniciar sesión.");
  }

  // ── Login ──
  async function login(identifier: string, password: string) {
    setLoading(true);
    try {
      const { data, error } = await api<SessionResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password }),
      });

      if (error || !data?.success) throw new Error(error ?? "Login failed");
      startSession(data);
    } finally {
      setLoading(false);
    }
  }

  // ── Register (después de verificar el correo con código) ──
  async function register(username: string, email: string, password: string, fullName?: string) {
    setLoading(true);
    try {
      const { data, error } = await api<SessionResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, email, password, fullName, verifyToken: verifiedRef.current.get(email.trim().toLowerCase()) }),
      });

      if (error || !data?.success) throw new Error(error ?? "Registration failed");
      startSession(data);
    } finally {
      setLoading(false);
    }
  }

  // ── Comprobar si el usuario / correo ya existen (antes de mandar código) ──
  async function checkAvailability(username: string, email: string) {
    const { data, error } = await api<{ success: boolean; usernameTaken: boolean; emailTaken: boolean }>(
      "/auth/check-availability",
      { method: "POST", body: JSON.stringify({ username, email }) },
    );
    if (error || !data) throw new Error(error ?? "No se pudo comprobar la disponibilidad.");
    return { usernameTaken: !!data.usernameTaken, emailTaken: !!data.emailTaken };
  }

  // ── Enviar código de verificación al correo (registro / reset / cambio de correo) ──
  async function requestEmailCode(
    email: string,
    username?: string,
    lang?: string,
    purpose: "register" | "reset" | "email-change" = "register",
  ) {
    // El nombre solo se usa para saludar en el correo de registro (el backend ignora el resto).
    const { error } = await api("/send-verification", {
      method: "POST",
      body: JSON.stringify({ email, ...(purpose === "register" && username ? { username } : {}), lang: lang || prefLang, purpose }),
    });
    if (error) throw new Error(error);
  }

  // ── Logout ──
  // Estable (useCallback): se usa en dependencias de efectos.
  const logout = useCallback(() => {
    setUser(null);
    saveSession(null);
    setToken(null);
  }, []);

  // ── Forgot password (send verification code) ──
  async function forgotPassword(email: string) {
    setLoading(true);
    try {
      const { error } = await api("/send-verification", {
        method: "POST",
        body: JSON.stringify({ email, lang: prefLang, purpose: "reset" }),
      });

      if (error) throw new Error(error);
    } finally {
      setLoading(false);
    }
  }

  // ── Verify OTP code ──
  async function verifyCode(email: string, code: string): Promise<{ username: string; verifyToken: string }> {
    const { data, error } = await api<{ success: boolean; username: string; verifyToken?: string }>("/verify-code", {
      method: "POST",
      body: JSON.stringify({ email, code, lang: prefLang }),
    });

    if (error || !data?.success) throw new Error(error ?? "Invalid code");
    const verifyToken = data.verifyToken ?? "";
    verifiedRef.current.set(email.trim().toLowerCase(), verifyToken);
    return { username: data.username, verifyToken };
  }

  // ── Change password ──
  async function changePassword(currentPassword: string, newPassword: string) {
    if (!user) throw new Error("Not logged in");
    setLoading(true);
    try {
      // El backend identifica al usuario por el token y devuelve uno nuevo (el anterior deja de
      // valer porque lleva la huella de la contraseña vieja).
      const { data, error, status } = await api<{ token?: string }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      if (status === 401) expireSession();
      if (error) throw new Error(error);
      if (data?.token) setToken(data.token);
    } finally {
      setLoading(false);
    }
  }

  // ── Update profile ──
  // `avatar` es solo local (no hay columna en el backend). `newEmail` cambia el
  // correo de la cuenta y requiere haber verificado ese correo con un código.
  async function updateProfile(data: Partial<User> & { newEmail?: string }) {
    if (!user) return;
    setLoading(true);
    try {
      // El backend identifica al usuario por el token de sesión.
      const body: Record<string, unknown> = {};
      if (data.username !== undefined) body.username = data.username;
      if (data.phone    !== undefined) body.phone    = data.phone;
      if (data.fullName !== undefined) body.fullName = data.fullName;
      if (data.newEmail) {
        body.newEmail = data.newEmail;
        body.verifyToken = verifiedRef.current.get(data.newEmail.trim().toLowerCase());
      }

      // Si solo se cambia el avatar (local), no llamamos al backend.
      if (Object.keys(body).length > 0) {
        const { data: res, error, status } = await api<{ user?: User }>("/auth/update-profile", {
          method: "PUT",
          body: JSON.stringify(body),
        });
        if (status === 401) expireSession();
        if (error) throw new Error(error);
        // El backend devuelve el usuario actualizado (incl. email nuevo).
        const merged = { ...user, ...data, ...(res?.user ?? {}) };
        delete (merged as { newEmail?: string }).newEmail;
        setUser(merged);
        saveSession(merged);
        return;
      }

      const updatedUser = { ...user, ...data };
      if ("avatar" in data) saveAvatar(user.id, data.avatar);
      setUser(updatedUser);
      saveSession(updatedUser);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthContext.Provider value={{
      user, loading, login, register, logout,
      checkAvailability, requestEmailCode, forgotPassword, verifyCode, updateProfile, changePassword,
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
