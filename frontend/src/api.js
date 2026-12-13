// Pemanggil REST API backend
const BASE = import.meta.env.VITE_API_URL || '/api';
let token = sessionStorage.getItem('pos_token') || null;

export function setToken(t) {
  token = t;
  if (t) sessionStorage.setItem('pos_token', t);
  else sessionStorage.removeItem('pos_token');
}

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.pesan || 'Tidak dapat terhubung ke server.');
    err.status = res.status;
    throw err;
  }
  return data;
}
