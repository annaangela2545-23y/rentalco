import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Vehicle, Booking, Addon, BookingAddon } from '../../app/components/shared/types';

type AppImportMetaEnv = {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
};

const env = import.meta as ImportMeta & { env?: AppImportMetaEnv };

export type UserRole = 'customer' | 'admin';

const supabaseUrl = env.env?.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseKey =
  env.env?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  env.env?.VITE_SUPABASE_ANON_KEY?.trim() ||
  '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;

function getClient(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase is not configured');
  }
  return supabase;
}

function toVehicle(row: Record<string, any>): Vehicle {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    category: row.category,
    type: row.type,
    status: row.status,
    dailyRate: Number(row.daily_rate ?? 0),
    hourlyRate: Number(row.hourly_rate ?? 0),
    depositAmount: Number(row.deposit_amount ?? 0),
    image: String(row.image ?? ''),
    plateNumber: String(row.plate_number ?? ''),
    year: Number(row.year ?? 0),
    color: String(row.color ?? ''),
    engineSize: row.engine_size ?? undefined,
    batteryRange: row.battery_range ?? undefined,
    maxSpeed: Number(row.max_speed ?? 0),
    odometer: Number(row.odometer ?? 0),
    batteryHealth: row.battery_health ?? undefined,
    lastMaintenance: String(row.last_maintenance ?? ''),
    description: String(row.description ?? ''),
    bufferEndsAt: row.buffer_ends_at ?? null,
    maintenanceLog: Array.isArray(row.maintenance_log) ? row.maintenance_log : [],
  };
}

function toAddon(row: Record<string, any>): Addon {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    icon: String(row.icon ?? ''),
    pricePerDay: Number(row.price_per_day ?? 0),
    pricePerHour: Number(row.price_per_hour ?? 0),
    totalStock: Number(row.total_stock ?? 0),
    rented: Number(row.rented ?? 0),
  };
}

function toBooking(row: Record<string, any>): Booking {
  const bookingAddons: BookingAddon[] = Array.isArray(row.booking_addons)
    ? row.booking_addons.map((item: Record<string, any>) => ({ addonId: String(item.addon_id), qty: Number(item.qty ?? 1) }))
    : [];

  return {
    id: String(row.id),
    vehicleId: String(row.vehicle_id ?? ''),
    customerName: String(row.customer_name ?? ''),
    customerEmail: String(row.customer_email ?? ''),
    customerPhone: String(row.customer_phone ?? ''),
    startTime: String(row.start_time ?? ''),
    endTime: String(row.end_time ?? ''),
    rentalType: row.rental_type === 'daily' ? 'daily' : 'hourly',
    status: row.status,
    addons: bookingAddons,
    rentalFee: Number(row.rental_fee ?? 0),
    depositAmount: Number(row.deposit_amount ?? 0),
    depositStatus: row.deposit_status,
    kycVerified: Boolean(row.kyc_verified),
    kycDocType: String(row.kyc_doc_type ?? ''),
    preRidePhotos: Number(row.pre_ride_photos ?? 0),
    postRidePhotos: Number(row.post_ride_photos ?? 0),
    stripePaymentId: String(row.stripe_payment_id ?? ''),
    stripeDepositId: String(row.stripe_deposit_id ?? ''),
    pickupNotes: String(row.pickup_notes ?? ''),
    returnNotes: String(row.return_notes ?? ''),
    damageReported: Boolean(row.damage_reported),
    damageAmount: Number(row.damage_amount ?? 0),
    lateFee: Number(row.late_fee ?? 0),
    qrScanned: Boolean(row.qr_scanned),
    checkedOutAt: row.checked_out_at ?? null,
    returnedAt: row.returned_at ?? null,
    bufferEndsAt: row.buffer_ends_at ?? null,
    adminNotes: row.admin_notes ?? undefined,
  };
}

function serializeVehicle(vehicle: Partial<Vehicle>): Record<string, any> {
  return {
    id: vehicle.id,
    name: vehicle.name,
    category: vehicle.category,
    type: vehicle.type,
    status: vehicle.status,
    daily_rate: vehicle.dailyRate,
    hourly_rate: vehicle.hourlyRate,
    deposit_amount: vehicle.depositAmount,
    image: vehicle.image,
    plate_number: vehicle.plateNumber,
    year: vehicle.year,
    color: vehicle.color,
    engine_size: vehicle.engineSize,
    battery_range: vehicle.batteryRange,
    max_speed: vehicle.maxSpeed,
    odometer: vehicle.odometer,
    battery_health: vehicle.batteryHealth,
    last_maintenance: vehicle.lastMaintenance,
    description: vehicle.description,
    buffer_ends_at: vehicle.bufferEndsAt,
    maintenance_log: vehicle.maintenanceLog,
  };
}

function serializeAddon(addon: Partial<Addon>): Record<string, any> {
  return {
    id: addon.id,
    name: addon.name,
    description: addon.description,
    icon: addon.icon,
    price_per_day: addon.pricePerDay,
    price_per_hour: addon.pricePerHour,
    total_stock: addon.totalStock,
    rented: addon.rented,
  };
}

function serializeBooking(booking: Partial<Booking>): Record<string, any> {
  return {
    id: booking.id,
    vehicle_id: booking.vehicleId,
    customer_name: booking.customerName,
    customer_email: booking.customerEmail,
    customer_phone: booking.customerPhone,
    start_time: booking.startTime,
    end_time: booking.endTime,
    rental_type: booking.rentalType,
    status: booking.status,
    rental_fee: booking.rentalFee,
    deposit_amount: booking.depositAmount,
    deposit_status: booking.depositStatus,
    kyc_verified: booking.kycVerified,
    kyc_doc_type: booking.kycDocType,
    pre_ride_photos: booking.preRidePhotos,
    post_ride_photos: booking.postRidePhotos,
    stripe_payment_id: booking.stripePaymentId,
    stripe_deposit_id: booking.stripeDepositId,
    pickup_notes: booking.pickupNotes,
    return_notes: booking.returnNotes,
    damage_reported: booking.damageReported,
    damage_amount: booking.damageAmount,
    late_fee: booking.lateFee,
    qr_scanned: booking.qrScanned,
    checked_out_at: booking.checkedOutAt,
    returned_at: booking.returnedAt,
    buffer_ends_at: booking.bufferEndsAt,
    admin_notes: booking.adminNotes,
  };
}

export async function fetchVehicles(): Promise<Vehicle[]> {
  const { data, error } = await getClient().from('vehicles').select('*').order('id');
  if (error) throw error;
  return (data ?? []).map(toVehicle);
}

export async function fetchAddons(): Promise<Addon[]> {
  const { data, error } = await getClient().from('addons').select('*').order('id');
  if (error) throw error;
  return (data ?? []).map(toAddon);
}

export async function fetchBookings(): Promise<Booking[]> {
  const { data, error } = await getClient()
    .from('bookings')
    .select('*, booking_addons(addon_id, qty)')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []).map(toBooking);
}

export async function createVehicle(vehicle: Vehicle): Promise<Vehicle> {
  const { data, error } = await getClient().from('vehicles').insert([serializeVehicle(vehicle)]).select('*').single();
  if (error) throw error;
  return toVehicle(data as Record<string, any>);
}

export async function updateVehicle(id: string, changes: Partial<Vehicle>): Promise<Vehicle> {
  const { data, error } = await getClient().from('vehicles').update(serializeVehicle(changes)).eq('id', id).select('*').single();
  if (error) throw error;
  return toVehicle(data as Record<string, any>);
}

export async function deleteVehicle(id: string): Promise<void> {
  const { error } = await getClient().from('vehicles').delete().eq('id', id);
  if (error) throw error;
}

export async function createAddon(addon: Addon): Promise<Addon> {
  const { data, error } = await getClient().from('addons').insert([serializeAddon(addon)]).select('*').single();
  if (error) throw error;
  return toAddon(data as Record<string, any>);
}

export async function updateAddon(id: string, changes: Partial<Addon>): Promise<Addon> {
  const { data, error } = await getClient().from('addons').update(serializeAddon(changes)).eq('id', id).select('*').single();
  if (error) throw error;
  return toAddon(data as Record<string, any>);
}

export async function createBooking(booking: Booking): Promise<Booking> {
  const { data, error } = await getClient().from('bookings').insert([serializeBooking(booking)]).select('*').single();
  if (error) throw error;

  if (booking.addons.length > 0) {
    const rows = booking.addons.map(item => ({ booking_id: booking.id, addon_id: item.addonId, qty: item.qty }));
    const { error: addonError } = await getClient().from('booking_addons').insert(rows);
    if (addonError) throw addonError;
  }

  return toBooking(data as Record<string, any>);
}

export async function updateBooking(id: string, changes: Partial<Booking>): Promise<Booking> {
  const { data, error } = await getClient().from('bookings').update(serializeBooking(changes)).eq('id', id).select('*').single();
  if (error) throw error;

  if (changes.addons) {
    const { error: deleteError } = await getClient().from('booking_addons').delete().eq('booking_id', id);
    if (deleteError) throw deleteError;

    if (changes.addons.length > 0) {
      const rows = changes.addons.map(item => ({ booking_id: id, addon_id: item.addonId, qty: item.qty }));
      const { error: insertError } = await getClient().from('booking_addons').insert(rows);
      if (insertError) throw insertError;
    }
  }

  return toBooking(data as Record<string, any>);
}

export async function getCurrentSessionUser(): Promise<{ id: string; email: string; role: UserRole }> {
  const client = getClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) {
    throw new Error(error?.message ?? 'No active session');
  }

  const role = (user.user_metadata?.role as UserRole | undefined) ?? 'customer';
  return { id: user.id, email: user.email ?? '', role };
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await getClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  const user = data.user;
  const role = (user?.user_metadata?.role as UserRole | undefined) ?? 'customer';
  return { id: user?.id ?? '', email: user?.email ?? email, role };
}

export async function signUpWithEmail(email: string, password: string, role: UserRole) {
  const { data, error } = await getClient().auth.signUp({
    email,
    password,
    options: { data: { role } },
  });
  if (error) throw error;
  const user = data.user;
  return { id: user?.id ?? '', email: user?.email ?? email, role };
}

export async function signOutFromSupabase(): Promise<{ ok: boolean }> {
  const { error } = await getClient().auth.signOut();
  if (error) throw error;
  return { ok: true };
}

export async function demoLogin(role: UserRole) {
  const demoEmail = role === 'admin' ? 'admin@rentalco.com' : 'customer@rentalco.com';
  const demoPassword = role === 'admin' ? 'admin1234' : 'demo1234';

  try {
    return await signInWithEmail(demoEmail, demoPassword);
  } catch {
    return signUpWithEmail(demoEmail, demoPassword, role);
  }
}
