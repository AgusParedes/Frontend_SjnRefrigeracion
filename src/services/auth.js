// Autenticación preparada para conectar con el backend.
// Contrato esperado del backend:
// POST /api/auth/login  { username, password } -> { token, user }
// GET  /api/auth/me                    -> { user }
// POST /api/auth/logout                -> { ok: true }

const USAR_MOCK = import.meta.env.VITE_API_MOCK !== "false";
const TOKEN_KEY = "sjn_auth_token";
const MOCK_SESSION_KEY = "sjn_mock_session";

async function leerRespuesta(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || "No se pudo completar la autenticación.");
  }
  return data;
}

export async function obtenerSesion() {
  if (USAR_MOCK) {
    const guardada = sessionStorage.getItem(MOCK_SESSION_KEY);
    return guardada ? JSON.parse(guardada) : null;
  }

  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;

  try {
    const res = await fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await leerRespuesta(res);
    return data.user ?? data;
  } catch (error) {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

export async function iniciarSesion(username, password) {
  if (USAR_MOCK) {
    // En modo demostración cualquier par de campos no vacíos permite probar la app.
    await new Promise((resolve) => setTimeout(resolve, 350));
    const user = { nombre: username, username };
    sessionStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(user));
    return user;
  }

  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await leerRespuesta(res);
  if (!data.token) throw new Error("El servidor no devolvió el token de acceso.");
  localStorage.setItem(TOKEN_KEY, data.token);
  return data.user ?? { username };
}

export async function cerrarSesion() {
  if (USAR_MOCK) {
    sessionStorage.removeItem(MOCK_SESSION_KEY);
    return;
  }

  const token = localStorage.getItem(TOKEN_KEY);
  try {
    if (token) {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export const obtenerToken = () => localStorage.getItem(TOKEN_KEY);
