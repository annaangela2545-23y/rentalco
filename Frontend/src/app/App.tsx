"use client";

import { useState, useCallback, useEffect } from 'react';
import { Toaster, toast } from 'sonner';
import { Bike, ShieldCheck, Loader2, RefreshCw, LogOut, Users, Activity } from 'lucide-react';
import { CustomerPortal } from './components/CustomerPortal';
import { AdminPortal } from './components/AdminPortal';
import { AuthScreen } from './components/AuthScreen';
import type { UserRole } from '../utils/supabase/client';
import type { Vehicle, Booking, Addon } from './components/shared/types';
import { API_URL as API, API_HEADERS as HEADERS, apiFetch, checkBackend, phpLogout, phpMe } from '../utils/api';

type Portal = 'customer' | 'admin';

interface AuthState {
  userId: string;
  role: UserRole;
  email: string;
}

function readStoredList<T>(key: string): T[] {
  const raw = localStorage.getItem(key);
  if (!raw) return [];

  try {
    return JSON.parse(raw) as T[];
  } catch {
    return [];
  }
}

// Seed data for localStorage fallback
async function seedLocalStorage() {
  const T = (offsetHours: number) => {
    const d = new Date('2026-05-25T00:00:00Z');
    d.setHours(d.getHours() + offsetHours);
    return d.toISOString();
  };

  const vehicles: Vehicle[] = [
    { id: 'V001', name: 'Honda PCX 125', category: 'scooter', type: 'fuel', status: 'available', dailyRate: 35, hourlyRate: 8, depositAmount: 200, image: 'https://images.unsplash.com/photo-1554223789-df81106a45ed?w=600&q=80', plateNumber: 'SCT-1021', year: 2023, color: 'Pearl White', engineSize: '125cc', maxSpeed: 95, odometer: 12400, lastMaintenance: '2026-04-10', description: 'Nimble urban commuter with excellent fuel efficiency.' },
    { id: 'V002', name: 'Yamaha NMAX 155', category: 'scooter', type: 'fuel', status: 'available', dailyRate: 38, hourlyRate: 9, depositAmount: 200, image: 'https://images.unsplash.com/photo-1519750292352-c9fc17322ed7?w=600&q=80', plateNumber: 'SCT-1045', year: 2024, color: 'Matte Red', engineSize: '155cc', maxSpeed: 110, odometer: 8200, lastMaintenance: '2026-03-22', description: 'Premium maxi-scooter with sporty handling.' },
    { id: 'V003', name: 'Gogoro 2 Plus', category: 'scooter', type: 'electric', status: 'available', dailyRate: 45, hourlyRate: 11, depositAmount: 250, image: 'https://images.unsplash.com/photo-1566936737687-8f392a237b8b?w=600&q=80', plateNumber: 'ELS-2204', year: 2025, color: 'Storm Gray', batteryRange: 160, maxSpeed: 100, odometer: 3800, batteryHealth: 97, lastMaintenance: '2026-05-10', description: 'Smart electric scooter with swappable batteries.' },
    { id: 'V004', name: 'Super 73 R-Series', category: 'ebike', type: 'electric', status: 'available', dailyRate: 30, hourlyRate: 7, depositAmount: 150, image: 'https://images.unsplash.com/photo-1620802051782-725fa33db067?w=600&q=80', plateNumber: 'EBK-5501', year: 2024, color: 'Mojave Gold', batteryRange: 90, maxSpeed: 45, odometer: 2200, batteryHealth: 99, lastMaintenance: '2026-04-28', description: 'Moto-inspired e-bike with fat tires.' },
    { id: 'V005', name: 'Trek FX 3 Disc', category: 'bicycle', type: 'manual', status: 'available', dailyRate: 18, hourlyRate: 4, depositAmount: 80, image: 'https://images.unsplash.com/photo-1601067095185-b8b73ad7db10?w=600&q=80', plateNumber: 'BCY-7701', year: 2024, color: 'Matte Olive', maxSpeed: 0, odometer: 890, lastMaintenance: '2026-05-05', description: 'Versatile fitness hybrid bike.' },
  ];

  const addons: Addon[] = [
    { id: 'A001', name: 'Safety Helmet', description: 'DOT/ECE certified helmet, various sizes available', icon: 'helmet', pricePerDay: 5, pricePerHour: 1.5, totalStock: 15, rented: 0 },
    { id: 'A002', name: 'Safety Lock', description: 'High-security lock for vehicle protection', icon: 'lock', pricePerDay: 3, pricePerHour: 1, totalStock: 20, rented: 0 },
  ];

  const bookings: Booking[] = [];

  localStorage.setItem('vehicles', JSON.stringify(vehicles));
  localStorage.setItem('bookings', JSON.stringify(bookings));
  localStorage.setItem('addons', JSON.stringify(addons));

  return { vehicles, bookings, addons };
}

export default function App() {
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [portal, setPortal] = useState<Portal>('customer');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLocalMode, setIsLocalMode] = useState(false);

  // Restore session on mount
  useEffect(() => {
    let mounted = true;

    phpMe()
      .then(user => {
        if (!mounted) return;
        const role = user.role === 'admin' ? 'admin' : 'customer';
        setAuth({ userId: String(user.id), role, email: user.email });
        setPortal(role === 'admin' ? 'admin' : 'customer');
      })
      .catch(() => {
        // no active session
      })
      .finally(() => {
        if (mounted) setAuthChecking(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const backendOk = await checkBackend();
    setIsLocalMode(!backendOk);

    try {
      const [v, b, a] = await Promise.all([
        apiFetch<Vehicle[]>('/vehicles').catch(() => readStoredList<Vehicle>('vehicles')),
        apiFetch<Booking[]>('/bookings').catch(() => readStoredList<Booking>('bookings')),
        apiFetch<Addon[]>('/addons').catch(() => readStoredList<Addon>('addons')),
      ]);

      // Seed localStorage if empty
      if (v.length === 0 && b.length === 0 && a.length === 0) {
        const seeded = await seedLocalStorage();
        setVehicles(seeded.vehicles);
        setBookings(seeded.bookings);
        setAddons(seeded.addons);
      } else {
        setVehicles(v.slice().sort((a: Vehicle, b: Vehicle) => a.id.localeCompare(b.id)));
        setBookings(b.slice().sort((a: Booking, b: Booking) => a.id.localeCompare(b.id)));
        setAddons(a.slice().sort((a: Addon, b: Addon) => a.id.localeCompare(b.id)));
      }
    } catch (err) {
      console.error('Failed to load data:', err);
      // Don't show error for backend unavailable - just use localStorage
      if (!String(err).includes('BACKEND_UNAVAILABLE')) {
        setLoadError(String(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Load fleet data once authenticated
  useEffect(() => {
    if (auth) loadAll();
  }, [auth, loadAll]);

  // Auto-detect overdue + buffer release every 30 seconds
  useEffect(() => {
    if (!auth) return;
    const check = () => {
      const now = Date.now();

      // Promote active bookings past endTime → overdue; collect their vehicleIds
      const overdueVehicleIds = new Set<string>();
      setBookings(prev => prev.map(b => {
        if (b.status === 'active' && new Date(b.endTime).getTime() < now) {
          overdueVehicleIds.add(b.vehicleId);
          return { ...b, status: 'overdue' as const };
        }
        return b;
      }));

      // Sync vehicles: rented → overdue, buffer → available when expired
      setVehicles(prev => prev.map(v => {
        if (overdueVehicleIds.has(v.id) && v.status === 'rented') {
          return { ...v, status: 'overdue' as const };
        }
        if (v.status === 'buffer' && v.bufferEndsAt && new Date(v.bufferEndsAt).getTime() < now) {
          return { ...v, status: 'available' as const, bufferEndsAt: null };
        }
        return v;
      }));
    };
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, [auth]);

  const addVehicle = useCallback(async (vehicle: Vehicle) => {
    try {
      await apiFetch<Vehicle>('/vehicles', { method: 'POST', body: JSON.stringify(vehicle) });

      // Only update state/localStorage if API succeeded
      setVehicles(prev => {
        const updated = [...prev, vehicle].sort((a: Vehicle, b: Vehicle) => a.id.localeCompare(b.id));
        localStorage.setItem('vehicles', JSON.stringify(updated));
        return updated;
      });
      toast.success(`${vehicle.name} added to the fleet.`);
    } catch (err) {
      if (String(err).includes('BACKEND_UNAVAILABLE')) {
        // Offline: save locally with a clear offline notice
        setVehicles(prev => {
          const updated = [...prev, vehicle].sort((a: Vehicle, b: Vehicle) => a.id.localeCompare(b.id));
          localStorage.setItem('vehicles', JSON.stringify(updated));
          return updated;
        });
        toast.success(`${vehicle.name} added (offline mode).`);
      } else {
        // Real API error — propagate so the modal can show it
        throw err;
      }
    }
  }, []);

  const deleteVehicle = useCallback(async (id: string) => {
    setVehicles(prev => {
      const updated = prev.filter(v => v.id !== id);
      localStorage.setItem('vehicles', JSON.stringify(updated));
      return updated;
    });
    try {
      await apiFetch<void>(`/vehicles/${id}`, { method: 'DELETE' });
    } catch (err) {
      if (!String(err).includes('BACKEND_UNAVAILABLE')) {
        console.error('Backend sync failed:', err);
      }
    }
  }, []);

  const updateVehicle = useCallback(async (id: string, changes: Partial<Vehicle>) => {
    try {
      const updatedVehicle = await apiFetch<Vehicle>(`/vehicles/${id}`, {
        method: 'PUT',
        body: JSON.stringify(changes),
      });

      setVehicles(prev => {
        const updated = prev.map(v => v.id === id ? updatedVehicle : v);
        localStorage.setItem('vehicles', JSON.stringify(updated));
        return updated;
      });
    } catch (err) {
      if (String(err).includes('BACKEND_UNAVAILABLE')) {
        setVehicles(prev => {
          const updated = prev.map(v => v.id === id ? { ...v, ...changes } : v);
          localStorage.setItem('vehicles', JSON.stringify(updated));
          return updated;
        });
        return;
      }

      console.error('Backend sync failed:', err);
      throw err;
    }
  }, []);

  const updateBooking = useCallback(async (id: string, changes: Partial<Booking>) => {
    setBookings(prev => {
      const updated = prev.map(b => b.id === id ? { ...b, ...changes } : b);
      localStorage.setItem('bookings', JSON.stringify(updated));
      return updated;
    });

    const booking = bookings.find(b => b.id === id);
    if (booking) {
      const addonDeltas = new Map<string, number>();
      if (changes.addons) {
        const before = new Map(booking.addons.map(a => [a.addonId, a.qty] as const));
        const after = new Map(changes.addons.map(a => [a.addonId, a.qty] as const));
        const addonIds = new Set([...before.keys(), ...after.keys()]);
        addonIds.forEach(addonId => {
          const delta = (after.get(addonId) ?? 0) - (before.get(addonId) ?? 0);
          if (delta !== 0) addonDeltas.set(addonId, delta);
        });
      }

      if (changes.status === 'active') {
        setVehicles(prev => {
          const updated = prev.map(v => v.id === booking.vehicleId ? { ...v, status: 'rented' as Vehicle['status'] } : v);
          localStorage.setItem('vehicles', JSON.stringify(updated));
          return updated;
        });
        if (addonDeltas.size > 0) {
          setAddons(prev => {
            const updated = prev.map(a => {
              const delta = addonDeltas.get(a.id);
              return delta ? { ...a, rented: Math.max(0, a.rented + delta) } : a;
            });
            localStorage.setItem('addons', JSON.stringify(updated));
            return updated;
          });
        }
      } else if (changes.status === 'completed') {
        const bufferEndsAt = changes.bufferEndsAt ?? new Date(Date.now() + 30 * 60000).toISOString();
        setVehicles(prev => {
          const updated = prev.map(v => v.id === booking.vehicleId ? { ...v, status: 'buffer' as Vehicle['status'], bufferEndsAt } : v);
          localStorage.setItem('vehicles', JSON.stringify(updated));
          return updated;
        });
        if (booking.addons.length > 0) {
          setAddons(prev => {
            const updated = prev.map(a => {
              const ba = booking.addons.find(x => x.addonId === a.id);
              return ba ? { ...a, rented: Math.max(0, a.rented - ba.qty) } : a;
            });
            localStorage.setItem('addons', JSON.stringify(updated));
            return updated;
          });
        }
      } else if (changes.status === 'cancelled') {
        setVehicles(prev => {
          const updated = prev.map(v => v.id === booking.vehicleId ? { ...v, status: 'available' as Vehicle['status'], bufferEndsAt: null } : v);
          localStorage.setItem('vehicles', JSON.stringify(updated));
          return updated;
        });
        if (booking.addons.length > 0) {
          setAddons(prev => {
            const updated = prev.map(a => {
              const ba = booking.addons.find(x => x.addonId === a.id);
              return ba ? { ...a, rented: Math.max(0, a.rented - ba.qty) } : a;
            });
            localStorage.setItem('addons', JSON.stringify(updated));
            return updated;
          });
        }
      }
    }

    try {
      await apiFetch<Booking>(`/bookings/${id}`, { method: 'PUT', body: JSON.stringify(changes) });
    } catch (err) {
      // Silently use localStorage fallback - already saved above
      if (!String(err).includes('BACKEND_UNAVAILABLE')) {
        console.error('Backend sync failed:', err);
        toast.error('Failed to save booking update.');
      }
    }
  }, [bookings]);

  const updateAddon = useCallback(async (id: string, changes: Partial<Addon>) => {
    setAddons(prev => {
      const updated = prev.map(a => a.id === id ? { ...a, ...changes } : a);
      localStorage.setItem('addons', JSON.stringify(updated));
      return updated;
    });
    try {
      await apiFetch<Addon>(`/addons/${id}`, { method: 'PUT', body: JSON.stringify(changes) });
    } catch (err) {
      // Silently use localStorage fallback - already saved above
      if (!String(err).includes('BACKEND_UNAVAILABLE')) {
        console.error('Backend sync failed:', err);
        toast.error('Failed to save add-on update.');
      }
    }
  }, []);

  const addAddon = useCallback(async (addon: Addon) => {
    try {
      const created = await apiFetch<Addon>('/addons', { method: 'POST', body: JSON.stringify(addon) });
      setAddons(prev => {
        const updated = [...prev, created].sort((a: Addon, b: Addon) => a.id.localeCompare(b.id));
        localStorage.setItem('addons', JSON.stringify(updated));
        return updated;
      });
      toast.success(`${created.name} added to the add-on inventory.`);
    } catch (err) {
      if (String(err).includes('BACKEND_UNAVAILABLE')) {
        setAddons(prev => {
          const updated = [...prev, addon].sort((a: Addon, b: Addon) => a.id.localeCompare(b.id));
          localStorage.setItem('addons', JSON.stringify(updated));
          return updated;
        });
        toast.success(`${addon.name} added (offline mode).`);
      } else {
        throw err;
      }
    }
  }, []);

  const addBooking = useCallback(async (booking: Booking) => {
    setBookings(prev => {
      const updated = [...prev, booking];
      localStorage.setItem('bookings', JSON.stringify(updated));
      return updated;
    });
    setVehicles(prev => {
      const updated = prev.map(v => v.id === booking.vehicleId ? { ...v, status: 'rented' as Vehicle['status'] } : v);
      localStorage.setItem('vehicles', JSON.stringify(updated));
      return updated;
    });
    if (booking.addons.length > 0) {
      setAddons(prev => {
        const updated = prev.map(a => {
          const ba = booking.addons.find(x => x.addonId === a.id);
          return ba ? { ...a, rented: a.rented + ba.qty } : a;
        });
        localStorage.setItem('addons', JSON.stringify(updated));
        return updated;
      });
    }
    try {
      await apiFetch<Booking>('/bookings', { method: 'POST', body: JSON.stringify(booking) });
    } catch (err) {
      // Silently use localStorage fallback - already saved above
      if (!String(err).includes('BACKEND_UNAVAILABLE')) {
        console.error('Backend sync failed:', err);
      }
    }
    toast.success('Booking created successfully.');
  }, []);

  async function handleSignOut() {
    try {
      await phpLogout();
    } catch (err) {
      console.warn('Logout failed:', err);
    } finally {
      setAuth(null);
      setVehicles([]);
      setBookings([]);
      setAddons([]);
      toast.success('Signed out successfully.');
    }
  }

  function handleAuth(userId: string, role: UserRole, email: string) {
    setAuth({ userId, role, email });
    setPortal(role === 'admin' ? 'admin' : 'customer');
    toast.success(`Welcome${role === 'admin' ? ', Admin' : ''}! Signed in as ${email}`);
  }

  const overdueCount = bookings.filter(b => b.status === 'overdue').length;
  const isAdmin = auth?.role === 'admin';

  // Auth check loading
  if (authChecking) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={28} className="animate-spin text-gray-400" />
      </div>
    );
  }

  // Not authenticated → show auth screen
  if (!auth) {
    return (
      <>
        <Toaster richColors position="top-right" />
        <AuthScreen onAuth={handleAuth} />
      </>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <Toaster richColors position="top-right" />

      {/* Global Header */}
      <header className="bg-[#030213] text-white h-14 flex items-center px-5 gap-4 shrink-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-white/10 rounded-lg flex items-center justify-center">
            <Bike size={16} className="text-white" />
          </div>
          <span className="text-sm text-white/90">RentalCo</span>
        </div>

        {/* Portal switcher — admin can switch, customers are locked to customer view */}
        {isAdmin ? (
          <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1 ml-2">
            <button
              onClick={() => setPortal('customer')}
              className={`px-4 py-1.5 rounded-lg text-sm transition-colors ${portal === 'customer' ? 'bg-white text-[#030213]' : 'text-white/60 hover:text-white'}`}
            >
              Customer View
            </button>
            <button
              onClick={() => setPortal('admin')}
              className={`relative px-4 py-1.5 rounded-lg text-sm transition-colors ${portal === 'admin' ? 'bg-white text-[#030213]' : 'text-white/60 hover:text-white'}`}
            >
              Admin Portal
              {overdueCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-xs flex items-center justify-center text-white">
                  {overdueCount}
                </span>
              )}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 ml-2">
            <span className="flex items-center gap-1.5 bg-blue-500/20 text-blue-300 text-xs px-3 py-1.5 rounded-lg">
              <Users size={12} /> Customer
            </span>
          </div>
        )}

        {/* Right side: status + user info + sign out */}
        <div className="ml-auto flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-white/40">
            {loading ? (
              <><Loader2 size={13} className="text-amber-400 animate-spin" /><span>Loading…</span></>
            ) : loadError ? (
              <><span className="text-red-400">Connection error</span><button onClick={loadAll} className="text-white/60 hover:text-white ml-1"><RefreshCw size={12} /></button></>
            ) : isLocalMode ? (
              <><Activity size={13} className="text-blue-400" /><span>Local Mode</span></>
            ) : (
              <><ShieldCheck size={13} className="text-emerald-400" /><span>Live</span></>
            )}
          </div>

          {/* User pill */}
          <div className="flex items-center gap-2 bg-white/10 rounded-xl px-3 py-1.5">
            <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs text-white">
              {auth.email.charAt(0).toUpperCase()}
            </div>
            <span className="text-xs text-white/80 hidden sm:block max-w-32 truncate">{auth.email}</span>
            {isAdmin && <span className="text-xs bg-amber-500/30 text-amber-300 px-1.5 py-0.5 rounded-md">Admin</span>}
          </div>

          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors px-2 py-1.5 rounded-lg hover:bg-white/10"
            title="Sign out"
          >
            <LogOut size={14} />
            <span className="hidden sm:block">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Portal Content */}
      <div className="flex-1 overflow-hidden">
        {loading && vehicles.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-gray-400">
              <Loader2 size={32} className="animate-spin" />
              <span className="text-sm">Loading fleet data…</span>
            </div>
          </div>
        ) : loadError && vehicles.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="flex flex-col items-center gap-4 text-center max-w-sm">
              <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                <RefreshCw size={20} className="text-red-400" />
              </div>
              <div>
                <p className="text-sm text-gray-700 mb-1">Could not connect to backend</p>
                <p className="text-xs text-gray-400 mb-3 font-mono break-all">{loadError}</p>
                <button onClick={loadAll} className="px-4 py-2 bg-[#030213] text-white text-sm rounded-lg hover:bg-gray-800">
                  Retry
                </button>
              </div>
            </div>
          </div>
        ) : portal === 'customer' ? (
          <div className="h-full overflow-y-auto">
            <CustomerPortal
              vehicles={vehicles}
              bookings={bookings}
              addons={addons}
              onAddBooking={addBooking}
              onUpdateBooking={updateBooking}
              userEmail={auth.email}
            />
          </div>
        ) : (
          <AdminPortal
            vehicles={vehicles}
            bookings={bookings}
            addons={addons}
            onAddVehicle={addVehicle}
            onAddAddon={addAddon}
            onUpdateVehicle={updateVehicle}
            onDeleteVehicle={deleteVehicle}
            onUpdateBooking={updateBooking}
            onUpdateAddon={updateAddon}
            onRefresh={loadAll}
            apiUrl={API}
            apiHeaders={HEADERS}
          />
        )}
      </div>
    </div>
  );
}
