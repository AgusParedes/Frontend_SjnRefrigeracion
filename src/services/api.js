import { apiMock } from "./apiMock";
import { obtenerToken } from "./auth";

// Por defecto usa datos de ejemplo. Con VITE_API_MOCK=false (archivo .env) usa el backend real.
const USAR_MOCK = import.meta.env.VITE_API_MOCK !== "false";

export async function api(ruta, method = "GET", body) {
  if (USAR_MOCK) return apiMock(ruta, method, body);
  const token = obtenerToken();
  const res = await fetch(`/api/${ruta}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "No se pudo completar la operación"), { errores: data.errores });
  return data;
}

// null en modo de prueba: el PDF lo genera el backend
export const urlPdf = (turnoId) => (USAR_MOCK ? null : `/api/fichas/turno/${turnoId}/pdf`);
