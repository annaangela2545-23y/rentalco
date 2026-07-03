// src/api.js
const BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  import.meta.env.NEXT_PUBLIC_API_URL ||
  'https://rentalco.ct.ws/api'
).replace(/\/+$/, '');

export async function getUsers() {
  const res = await fetch(`${BASE_URL}/users`);
  return res.json();
}
