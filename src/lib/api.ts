const API_URL = process.env.NEXT_PUBLIC_API_URL!;
const API_KEY = process.env.NEXT_PUBLIC_API_KEY!;

// Token de sesión del usuario (lo entrega el backend al iniciar sesión o registrarse). Las rutas
// privadas del backend (perfil, contraseña, historial de pedidos) lo exigen.
export const TOKEN_KEY = "kidstore_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* almacenamiento no disponible */
  }
}

const pageIsEN = () => typeof document !== "undefined" && document.documentElement.lang === "en";
const offline = () => pageIsEN()
  ? "No connection. Check your internet and try again."
  : "Sin conexión. Revisa tu internet e inténtalo de nuevo.";
const serverDown = (status: number) => pageIsEN()
  ? `The server didn't respond (error ${status}). Try again in a moment.`
  : `El servidor no respondió (error ${status}). Inténtalo de nuevo en un momento.`;

export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<{ data: T | null; error: string | null; status: number }> {
  const token = getToken();
  try {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": API_KEY,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
      return { data: null, error: json.error ?? json.message ?? serverDown(res.status), status: res.status };
    }

    return { data: json as T, error: null, status: res.status };
  } catch {
    // Sin conexión ("Failed to fetch", "Load failed"…): mensaje claro en el idioma de la página.
    return { data: null, error: offline(), status: 0 };
  }
}
