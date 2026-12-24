"use client";

import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from "react";
import { tokenExpired } from "@/components/auth/token";
import { TOKEN_KEY, api, getToken, setToken } from "@/lib/api";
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
// Código que el servidor da a este aparato al entrar bien. Si alguien prueba contraseñas desde otro lado y la cuenta se
// frena, su dueño sigue entrando desde aquí. No abre nada por sí solo: por eso NO se borra al cerrar sesión.
const DEVICE_KEY = "kidstore_device";

// La foto de perfil se guarda aparte, por cuenta y solo en este dispositivo: así no se pierde al
// cerrar sesión y la sesión guardada queda liviana.
const avatarKey = (id: User["id"]) => `kidstore_avatar_${id}`;
function withAvatar(user: User): User {
  try {
    const a = localStorage.getItem(avatarKey(user.id));
    return a ? { ...user, avatar: a } : user;
  } catch { return user; }
}

const stored = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

function getSession(): User | null {
  try {
    const u = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as User | null;
    // Dañada o de una versión muy vieja: sin usuario y correo no hay cuenta que mostrar.
    if (!u || typeof u.username !== "string" || !u.username || typeof u.email !== "string" || !u.email) return null;
    // Sesiones antiguas con la foto dentro: se pasa a su propia clave.
    if (u.avatar && !localStorage.getItem(avatarKey(u.id))) {
      try { localStorage.setItem(avatarKey(u.id), u.avatar); } catch { /* sin espacio */ }
    }
    return withAvatar(u);
  } catch { return null; }
}
/** false = el navegador no dejó guardar (sin espacio o almacenamiento bloqueado). */
function saveSession(user: User | null): boolean {
  try {
    if (!user) { localStorage.removeItem(SESSION_KEY); return true; }
    const { avatar, ...rest } = user;
    void avatar;
    localStorage.setItem(SESSION_KEY, JSON.stringify(rest));
    return true;
  } catch { return false; }
}
function saveAvatar(id: User["id"], avatar: string | undefined) {
  try {
    if (avatar) localStorage.setItem(avatarKey(id), avatar);
    else localStorage.removeItem(avatarKey(id));
  } catch { /* sin espacio: la foto queda solo en esta visita */ }
}

// Respuesta de login / registro: el usuario, el token de sesión firmado por el backend y el código de este aparato.
type SessionResponse = { success: boolean; user: User; token?: string; device?: string };

// El servidor guarda la verificación 15 min; un minuto menos para no llegar tarde.
const VERIFIED_MS = 14 * 60_000;
const verifiedKey = (email: string, purpose: CodePurpose) => `${purpose}:${email.trim().toLowerCase()}`;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user,    setUser]    = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);
  const { lang } = usePreferences();
  const EN = lang === "EN";
  // Correos verificados en esta pestaña → su token de un solo uso (solo en memoria).
  const verifiedRef = useRef(new Map<string, { token: string; at: number }>());
  const verifiedToken = (email: string, purpose: CodePurpose) => {
    const v = verifiedRef.current.get(verifiedKey(email, purpose));
    return v && Date.now() - v.at < VERIFIED_MS ? v.token : undefined;
  };

  // Restaura la sesión al cargar. Las que ya no sirven para las rutas privadas del backend (de antes del token, con el
  // token vencido o dañadas) se cierran y el usuario vuelve a iniciar sesión.
  useEffect(() => {
    const saved = getSession(), token = getToken();
    if (saved && token && !tokenExpired(token)) {
      // Se lee al montar (localStorage no existe en el servidor): un valor inicial distinto rompería la hidratación.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(saved);
    } else if (token || stored(SESSION_KEY)) {
      saveSession(null);
      setToken(null);
      setExpired(true);
    }
    setLoading(false);
  }, []);

  // La sesión puede cambiar en otra pestaña (salir, o entrar con otra cuenta) y esta la sigue. Si no, seguiría mostrando
  // una cuenta y guardando los cambios en la otra.
  useEffect(() => {
    const follow = () => {
      const now = getToken() ? getSession() : null;
      setUser((u) => (JSON.stringify(u) === JSON.stringify(now) ? u : now));
    };
    const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === SESSION_KEY || e.key === TOKEN_KEY) follow(); };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) follow(); }; // «atrás» puede traer la página congelada
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onShow);
    return () => { window.removeEventListener("storage", onStorage); window.removeEventListener("pageshow", onShow); };
  }, []);

  // Los mensajes sin leer son de la cuenta abierta: al salir o cambiar de cuenta se empieza de cero.
  const userId = user?.id;
  useEffect(() => { setUnreadMessages(0); }, [userId]);

  /** Error con el texto en el idioma de la web (el servidor contesta a casi todo en español). */
  const failure = (error: string, status: number, code?: string) => new AuthError(
    code === "TOO_MANY" ? (EN ? "Too many attempts. Wait a few minutes and try again." : "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.")
      : status >= 500 && /interno/i.test(error) ? (EN ? "Something failed on our side. Try again in a moment." : "Algo falló de nuestro lado. Inténtalo de nuevo en un momento.")
      : error, status, code);

  function startSession(res: SessionResponse) {
    setToken(res.token ?? null);
    const u = withAvatar(res.user);
    if (!saveSession(u) || (res.token && getToken() !== res.token)) {
      closeSession(false);
      throw new AuthError(EN ? "Your browser isn't letting us keep you signed in. Leave private mode or free up some space and try again."
        : "Tu navegador no nos deja guardar tu sesión. Sal del modo privado o libera espacio e inténtalo de nuevo.", 507, "NO_STORAGE");
    }
    if (res.device) { try { localStorage.setItem(DEVICE_KEY, res.device); } catch { /* sin espacio: entra igual */ } }
    setUser(u);
    setExpired(false);
  }

  // ── Cerrar sesión ── Estables (useCallback): se usan en dependencias de efectos.
  const closeSession = useCallback((byItself: boolean) => {
    setUser(null);
    saveSession(null);
    setToken(null);
    setExpired(byItself);
  }, []);
  const logout = useCallback(() => closeSession(false), [closeSession]);
  const expireSession = useCallback(() => closeSession(true), [closeSession]);
  // Sesión caducada o cerrada desde otro dispositivo (el backend responde 401).
  function sessionGone(): never {
    expireSession();
    throw new AuthError(EN ? "Your session expired. Sign in again." : "Tu sesión venció, entra de nuevo.", 401);
  }

  // ── Login ──
  async function login(identifier: string, password: string) {
    const { data, error, status, code } = await api<SessionResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password, lang, device: stored(DEVICE_KEY) ?? undefined }),
    });
    if (error || !data?.success) throw failure(error ?? "", status, code);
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
      throw failure(error ?? "", status, code);
    }
    startSession(data);
  }

  // ── Comprobar si el usuario / correo ya existen (antes de mandar código) ──
  async function checkAvailability(username: string, email: string) {
    const { data, error, status, code } = await api<{ success: boolean; usernameTaken: boolean; emailTaken: boolean }>(
      "/auth/check-availability",
      { method: "POST", body: JSON.stringify({ username, email }) },
    );
    if (error || !data) throw failure(error ?? "", status, code);
    return { usernameTaken: !!data.usernameTaken, emailTaken: !!data.emailTaken };
  }

  // ── Enviar código de verificación al correo (registro / reset / cambio de correo) ──
  async function requestEmailCode(email: string, purpose: CodePurpose, username?: string) {
    // El nombre solo se usa para saludar en el correo de registro (el backend ignora el resto).
    const { error, status, code } = await api("/send-verification", {
      method: "POST",
      body: JSON.stringify({ email, ...(purpose === "register" && username ? { username } : {}), lang, purpose }),
    });
    // 400: el servidor no acepta el correo (por ejemplo «gmail.con»: ese final no existe).
    if (error) throw failure(status === 400 ? (EN ? "Check your email: that address isn't valid." : "Revisa tu correo: esa dirección no es válida.") : error, status, code);
    verifiedRef.current.delete(verifiedKey(email, purpose));
  }

  // ── Verify OTP code ──
  async function verifyCode(email: string, code: string, purpose: CodePurpose): Promise<{ verifyToken: string }> {
    const { data, error, status, code: why } = await api<{ success: boolean; verifyToken?: string }>("/verify-code", {
      method: "POST",
      body: JSON.stringify({ email, code, lang }),
    });
    if (error || !data?.success) throw failure(error ?? "", status, why);
    const verifyToken = data.verifyToken ?? "";
    verifiedRef.current.set(verifiedKey(email, purpose), { token: verifyToken, at: Date.now() });
    return { verifyToken };
  }
  const isVerified = (email: string, purpose: CodePurpose) => !!verifiedToken(email, purpose);

  // ── Change password ──
  const lostPassword = useRef<string | null>(null);
  async function changePassword(currentPassword: string, newPassword: string) {
    // El backend identifica al usuario por el token y devuelve uno nuevo (el anterior deja de
    // valer porque lleva la huella de la contraseña vieja).
    const { data, error, status, code } = await api<{ token?: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword, lang }),
    });
    // Se cortó la conexión en el intento anterior y la contraseña sí quedó cambiada: se entra con la nueva.
    if (status === 401 && lostPassword.current === newPassword && user && await login(user.email, newPassword).then(() => true, () => false)) return;
    lostPassword.current = status === 0 ? newPassword : null;
    if (status === 401) sessionGone();
    if (error) throw failure(error, status, code);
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
        throw failure(error, status, code);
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
