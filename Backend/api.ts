// =============================================================================
// src/utils/api.ts
// Drop this file in and import from it instead of building the API URL inline.
//
// Switch between backends by changing one of the supported env vars in your
// .env file:
//
//   InfinityFree: VITE_API_URL=https://rentalco.ct.ws/api
//   PHP/XAMPP:    VITE_API_BASE_URL=http://localhost/rentalco
//   Supabase:     VITE_API_BASE_URL=https://<id>.supabase.co/functions/v1/server/make-server-ec8c9f11
// =============================================================================

type AppImportMetaEnv = {
  VITE_API_BASE_URL?: string;
  VITE_API_URL?: string;
  NEXT_PUBLIC_API_URL?: string;
};

const env = import.meta as ImportMeta & { env?: AppImportMetaEnv };

export const API_URL = (
  env.env?.VITE_API_BASE_URL ||
  env.env?.VITE_API_URL ||
  env.env?.NEXT_PUBLIC_API_URL ||
  'https://rentalco.ct.ws/api'
).replace(/\/+$/, '');

// Headers for the PHP backend — no Authorization bearer needed;
// auth is handled by the PHP session cookie automatically.
export const API_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
};

let backendAvailable: boolean | null = null;

export async function checkBackend(): Promise<boolean> {
  if (backendAvailable !== null) return backendAvailable;
  try {
    const res = await fetch(`${API_URL}/health`, {
      headers: API_HEADERS,
      credentials: 'include',   // send session cookie
    });
    backendAvailable = res.ok;
  } catch {
    backendAvailable = false;
  }
  return backendAvailable;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const available = await checkBackend();
  if (!available) throw new Error('BACKEND_UNAVAILABLE');

  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',     // send session cookie on every request
    headers: { ...API_HEADERS, ...init?.headers },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${path} → ${res.status}: ${body}`);
  }

  return res.json() as Promise<T>;
}

// Auth helpers — call these instead of supabase.auth.*
export async function phpLogin(email: string, password: string) {
  return apiFetch<{ id: number; email: string; role: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function phpSignup(
  email: string,
  password: string,
  role: 'customer' | 'admin',
  adminCode?: string,
) {
  return apiFetch<{ id: number; email: string; role: string }>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password, role, adminCode }),
  });
}

export async function phpDemoLogin(role: 'customer' | 'admin') {
  return apiFetch<{ id: number; email: string; role: string }>(
    '/auth/demo-login',
    { method: 'POST', body: JSON.stringify({ role }) },
  );
}

export async function phpLogout() {
  return apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}

export async function phpMe() {
  return apiFetch<{ id: number; email: string; role: string }>('/auth/me');
}
