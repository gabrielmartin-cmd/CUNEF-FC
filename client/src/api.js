// =====================================================================================
// api.js — [P2 · Parte C] el ÚNICO archivo de React que llama a fetch().
// =====================================================================================
// Es la versión React de public/js/api.js (Práctica 1). Hace lo mismo:
//   1. monta la URL (rutas relativas '/api/...': el proxy de Vite las manda a Express, ver vite.config.js);
//   2. añade el token:  Authorization: Bearer <token>;
//   3. mira response.ok (fetch NO lanza error con un 404 o un 500: hay que comprobarlo nosotros);
//   4. devuelve el JSON, o LANZA un ApiError con el código, el mensaje y los errores por campo (400).
//
// Uso desde un componente:
//   import { api } from '../api';
//   const players = await api.get('/api/players' + query({ search: 'ca' }));
//   const created = await api.post('/api/players', { name: 'Lucas', ... });
//   await api.del('/api/players/7');
// =====================================================================================

// ---------- Dónde se guarda el token ----------
// localStorage: sobrevive a recargar la página y a cerrar el navegador (hasta que caduque a las 8 h).
// Lo decidimos en la Parte B (ver README, "Autenticación"). Solo este archivo y AuthContext lo tocan.
const TOKEN_KEY = 'cunef.token';

export const tokenStorage = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (token) => { try { localStorage.setItem(TOKEN_KEY, token); } catch { /* modo privado */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* modo privado */ } },
};

// Nombre del aviso que lanzamos cuando el servidor dice que el token ya no vale (401).
// AuthContext lo escucha y cierra la sesión en TODA la app (cabecera incluida).
export const SESSION_EXPIRED_EVENT = 'cunef:session-expired';

const NO_SERVER = 'The API did not answer: run "npm start" in the project folder (Express on port 3000).';

// Error con más información que un Error normal: el código HTTP y la lista [{ field, message }] de los 400.
// Los formularios usan `errors` para pintar cada mensaje junto a su campo.
export class ApiError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest(method, path, body) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStorage.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    // Aquí solo se llega si NO hay respuesta (Express apagado, sin red...).
    throw new ApiError(0, NO_SERVER);
  }

  if (response.status === 204) return null;              // DELETE correcto: sin cuerpo

  let data = null;
  try { data = await response.json(); } catch { /* respuesta sin JSON */ }

  if (!response.ok) {
    // Con Express apagado, el proxy de Vite responde 500/502 sin JSON.
    if (data === null) throw new ApiError(response.status, NO_SERVER);
    // Token caducado o inválido en una petición normal: avisamos para cerrar la sesión.
    // (En /api/auth/login un 401 significa "contraseña mal", no "sesión caducada".)
    if (response.status === 401 && token && !path.startsWith('/api/auth/login')) {
      tokenStorage.clear();
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    const errors = Array.isArray(data.errors) ? data.errors : [];
    const message = data.error || errors.map((e) => e.message).join('. ') || `Request failed (${response.status})`;
    throw new ApiError(response.status, message, errors);
  }
  return data;
}

// Atajos para no escribir el método cada vez.
export const api = {
  get: (path) => apiRequest('GET', path),
  post: (path, body) => apiRequest('POST', path, body),
  put: (path, body) => apiRequest('PUT', path, body),
  del: (path) => apiRequest('DELETE', path),
};

// Monta "?a=1&b=2" ignorando los valores vacíos:  query({ search: 'ca', position: '' }) -> "?search=ca"
export function query(params) {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') qs.set(key, value);
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}
