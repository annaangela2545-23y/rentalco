// =============================================================================
// src/utils/api.ts
// Thin compatibility layer that routes the app through Supabase directly.
// =============================================================================

import type { Vehicle, Booking, Addon } from '../app/components/shared/types';
import {
  createAddon,
  createBooking,
  createVehicle,
  deleteVehicle,
  demoLogin,
  fetchAddons,
  fetchBookings,
  fetchVehicles,
  getCurrentSessionUser,
  isSupabaseConfigured,
  signInWithEmail,
  signOutFromSupabase,
  signUpWithEmail,
  updateAddon,
  updateBooking,
  updateVehicle,
} from './supabase/client';

function resolveApiUrl(): string {
  const rawApiUrl =
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
    (import.meta.env.VITE_API_URL as string | undefined) ??
    (import.meta.env.NEXT_PUBLIC_API_URL as string | undefined) ??
    'https://rentalco.ct.ws/api';

  return rawApiUrl.replace(/\/+$/, '');
}

export const API_URL = resolveApiUrl();

export const API_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
};

let backendAvailable: boolean | null = null;

export async function checkBackend(): Promise<boolean> {
  if (backendAvailable !== null) return backendAvailable;
  backendAvailable = isSupabaseConfigured;
  return backendAvailable;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const available = await checkBackend();
  if (!available) throw new Error('BACKEND_UNAVAILABLE');

  const method = (init?.method ?? 'GET').toUpperCase();
  const body = init?.body ? JSON.parse(init.body as string) : undefined;

  switch (path) {
    case '/vehicles':
      if (method === 'GET') return (await fetchVehicles()) as T;
      if (method === 'POST') return (await createVehicle(body as Vehicle)) as T;
      break;
    case '/addons':
      if (method === 'GET') return (await fetchAddons()) as T;
      if (method === 'POST') return (await createAddon(body as Addon)) as T;
      break;
    case '/bookings':
      if (method === 'GET') return (await fetchBookings()) as T;
      if (method === 'POST') return (await createBooking(body as Booking)) as T;
      break;
    default: {
      const match = path.match(/^\/vehicles\/(.+)$/);
      if (match && method === 'PUT') return (await updateVehicle(match[1], body as Partial<Vehicle>)) as T;
      if (match && method === 'DELETE') {
        await deleteVehicle(match[1]);
        return undefined as T;
      }

      const bookingMatch = path.match(/^\/bookings\/(.+)$/);
      if (bookingMatch && method === 'PUT') return (await updateBooking(bookingMatch[1], body as Partial<Booking>)) as T;

      const addonMatch = path.match(/^\/addons\/(.+)$/);
      if (addonMatch && method === 'PUT') return (await updateAddon(addonMatch[1], body as Partial<Addon>)) as T;
    }
  }

  throw new Error(`Unsupported Supabase API path: ${path}`);
}

export async function phpLogin(email: string, password: string) {
  return signInWithEmail(email, password);
}

export async function phpSignup(email: string, password: string, role: 'customer' | 'admin', adminCode?: string) {
  if (role === 'admin' && adminCode && adminCode.trim() !== '') {
    // Admin code is validated in AuthScreen before calling this helper.
  }
  return signUpWithEmail(email, password, role);
}

export async function phpDemoLogin(role: 'customer' | 'admin') {
  return demoLogin(role);
}

export async function phpLogout() {
  return signOutFromSupabase();
}

export async function phpMe() {
  return getCurrentSessionUser();
}
