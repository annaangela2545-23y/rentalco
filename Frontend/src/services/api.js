const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost/backend/public/index.php';

export async function fetchVehicles() {
  const response = await fetch(`${API_BASE_URL}?resource=vehicles`);
  if (!response.ok) throw new Error('Failed to fetch vehicles');
  return response.json();
}

export async function fetchVehicle(id) {
  const response = await fetch(`${API_BASE_URL}?resource=vehicles&id=${id}`);
  if (!response.ok) throw new Error('Failed to fetch vehicle');
  return response.json();
}
