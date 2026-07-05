import { fetchVehicles as fetchSupabaseVehicles } from '../utils/supabase/client';

export async function fetchVehicles() {
  return fetchSupabaseVehicles();
}

export async function fetchVehicle(id) {
  const vehicles = await fetchSupabaseVehicles();
  return vehicles.find((vehicle) => vehicle.id === id) ?? null;
}
