import { t, tServer } from './i18n';

const TOKEN_KEY = 'edu_token';

// Sayt va server alohida joyda bo'lsa (masalan, sayt Vercel'da, server Railway'da),
// VITE_API_URL=https://server-manzili beriladi. Bo'sh bo'lsa so'rovlar shu saytning /api yo'liga ketadi
// (localhost'da Vite proxy orqali, Vercel'da vercel.json orqali).
const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/, '');

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

async function request(method, url, body) {
  let res;
  try {
    res = await fetch(`${API_URL}/api${url}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(t("Server bilan aloqa yo'q. Internetni tekshirib, qayta urinib ko'ring"));
  }
  let data = null;
  try { data = await res.json(); } catch { /* bo'sh yoki JSON bo'lmagan javob */ }
  if (res.status === 401 && url !== '/auth/login') {
    setToken(null);
    window.dispatchEvent(new Event('auth:logout'));
  }
  if (!res.ok) {
    if (data?.error) throw Object.assign(new Error(tServer(data.error)), { status: res.status });
    // JSON'siz 404 — so'rov umuman serverga yetmagan (masalan, sayt Vercel'da, server ulanmagan)
    if (res.status === 404) throw new Error(t('Server topilmadi (404): sayt serverga ulanmagan'));
    if (res.status >= 500) throw new Error(t("Server ishlamayapti ({0}). Birozdan keyin qayta urinib ko'ring", res.status));
    throw new Error(t('Xatolik ({0})', res.status));
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body = {}) => request('POST', url, body),
  put: (url, body = {}) => request('PUT', url, body),
  del: (url) => request('DELETE', url),
};
