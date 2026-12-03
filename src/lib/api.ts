export type Role = 'customer' | 'delivery_partner' | 'staff' | 'admin';
export type SessionUser = { id: number; name: string; email: string; role: Role };

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export function getSession(): { token: string; user: SessionUser } | null {
  const raw = localStorage.getItem('cakelytix-session');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function setSession(session: { token: string; user: SessionUser }) {
  localStorage.setItem('cakelytix-session', JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem('cakelytix-session');
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getSession()?.token;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> || {}),
  };
  if (isFormData) {
    delete headers['Content-Type'];
  }
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && token) {
    clearSession();
    window.location.assign('/login?sessionExpired=1');
    throw new Error('Your session expired. Please sign in again.');
  }
  if (!response.ok) throw new Error(body.message || `Request failed (${response.status})`);
  return body as T;
}
