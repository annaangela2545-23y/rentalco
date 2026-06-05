import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";

const app = new Hono();

app.use('*', logger(console.log));

app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// ─── Types ────────────────────────────────────────────────────────────────────

type VehicleStatus = 'available' | 'rented' | 'overdue' | 'maintenance' | 'buffer';
type BookingStatus = 'upcoming' | 'active' | 'overdue' | 'completed' | 'cancelled';
type DepositStatus = 'held' | 'captured' | 'voided';

interface Vehicle {
  id: string; name: string; category: string; type: string; status: VehicleStatus;
  dailyRate: number; hourlyRate: number; depositAmount: number; image: string;
  plateNumber: string; year: number; color: string; engineSize?: string;
  batteryRange?: number; maxSpeed: number; odometer: number; batteryHealth?: number;
  lastMaintenance: string; description: string; bufferEndsAt?: string | null;
}

interface BookingAddon { addonId: string; qty: number; }

interface Booking {
  id: string; vehicleId: string; customerName: string; customerEmail: string;
  customerPhone: string; startTime: string; endTime: string;
  rentalType: 'hourly' | 'daily'; status: BookingStatus; addons: BookingAddon[];
  rentalFee: number; depositAmount: number; depositStatus: DepositStatus;
  kycVerified: boolean; kycDocType: string; preRidePhotos: number; postRidePhotos: number;
  stripePaymentId: string; stripeDepositId: string; pickupNotes: string; returnNotes: string;
  damageReported: boolean; damageAmount: number; lateFee: number; qrScanned: boolean;
  checkedOutAt: string | null; returnedAt: string | null; bufferEndsAt: string | null;
}

interface Addon {
  id: string; name: string; description: string; icon: string;
  pricePerDay: number; pricePerHour: number; totalStock: number; rented: number;
}

// ─── Seed Data ────────────────────────────────────────────────────────────────

const T = (offsetHours: number) => {
  const d = new Date('2026-05-25T00:00:00Z');
  d.setHours(d.getHours() + offsetHours);
  return d.toISOString();
};

const SEED_VEHICLES: Vehicle[] = [
  { id: 'V001', name: 'Honda PCX 125', category: 'scooter', type: 'fuel', status: 'available', dailyRate: 35, hourlyRate: 8, depositAmount: 200, image: 'https://images.unsplash.com/photo-1554223789-df81106a45ed?w=600&q=80', plateNumber: 'SCT-1021', year: 2023, color: 'Pearl White', engineSize: '125cc', maxSpeed: 95, odometer: 12400, lastMaintenance: '2026-04-10', description: 'Nimble urban commuter with excellent fuel efficiency. Ideal for city exploration.' },
  { id: 'V002', name: 'Yamaha NMAX 155', category: 'scooter', type: 'fuel', status: 'rented', dailyRate: 38, hourlyRate: 9, depositAmount: 200, image: 'https://images.unsplash.com/photo-1519750292352-c9fc17322ed7?w=600&q=80', plateNumber: 'SCT-1045', year: 2024, color: 'Matte Red', engineSize: '155cc', maxSpeed: 110, odometer: 8200, lastMaintenance: '2026-03-22', description: 'Premium maxi-scooter with sporty handling and connected features.' },
  { id: 'V003', name: 'Vespa GTS 300', category: 'scooter', type: 'fuel', status: 'overdue', dailyRate: 55, hourlyRate: 13, depositAmount: 300, image: 'https://images.unsplash.com/photo-1519750292352-c9fc17322ed7?w=600&q=80&sat=-50', plateNumber: 'SCT-0888', year: 2023, color: 'Vintage Blue', engineSize: '278cc', maxSpeed: 130, odometer: 5100, lastMaintenance: '2026-05-01', description: 'Iconic Italian design meets modern performance. Premium touring scooter.' },
  { id: 'V004', name: 'Gogoro 2 Plus', category: 'scooter', type: 'electric', status: 'available', dailyRate: 45, hourlyRate: 11, depositAmount: 250, image: 'https://images.unsplash.com/photo-1566936737687-8f392a237b8b?w=600&q=80', plateNumber: 'ELS-2204', year: 2025, color: 'Storm Gray', batteryRange: 160, maxSpeed: 100, odometer: 3800, batteryHealth: 97, lastMaintenance: '2026-05-10', description: 'Smart electric scooter with swappable batteries and app connectivity.' },
  { id: 'V005', name: 'Super 73 R-Series', category: 'ebike', type: 'electric', status: 'available', dailyRate: 30, hourlyRate: 7, depositAmount: 150, image: 'https://images.unsplash.com/photo-1620802051782-725fa33db067?w=600&q=80', plateNumber: 'EBK-5501', year: 2024, color: 'Mojave Gold', batteryRange: 90, maxSpeed: 45, odometer: 2200, batteryHealth: 99, lastMaintenance: '2026-04-28', description: 'Moto-inspired e-bike with fat tires. Perfect for beach cruising and trails.' },
  { id: 'V006', name: 'KBO Breeze Step-Thru', category: 'ebike', type: 'electric', status: 'rented', dailyRate: 28, hourlyRate: 7, depositAmount: 150, image: 'https://images.unsplash.com/photo-1624243519828-52a0f2c88af3?w=600&q=80', plateNumber: 'EBK-5519', year: 2024, color: 'Midnight Black', batteryRange: 70, maxSpeed: 32, odometer: 4500, batteryHealth: 91, lastMaintenance: '2026-04-15', description: 'Comfortable step-through e-bike, great for all ages and daily commuting.' },
  { id: 'V007', name: 'Trek FX 3 Disc', category: 'bicycle', type: 'manual', status: 'available', dailyRate: 18, hourlyRate: 4, depositAmount: 80, image: 'https://images.unsplash.com/photo-1601067095185-b8b73ad7db10?w=600&q=80', plateNumber: 'BCY-7701', year: 2024, color: 'Matte Olive', maxSpeed: 0, odometer: 890, lastMaintenance: '2026-05-05', description: 'Versatile fitness hybrid bike, lightweight with hydraulic disc brakes.' },
  { id: 'V008', name: 'Specialized Sirrus X', category: 'bicycle', type: 'manual', status: 'maintenance', dailyRate: 22, hourlyRate: 5, depositAmount: 100, image: 'https://images.unsplash.com/photo-1561840884-9dda41ed54e4?w=600&q=80', plateNumber: 'BCY-7712', year: 2023, color: 'Gloss Tarmac', maxSpeed: 0, odometer: 6700, lastMaintenance: '2026-05-24', description: 'Premium adventure hybrid bike with wide-range gearing for any terrain.' },
  { id: 'V009', name: 'Himiway Cruiser', category: 'ebike', type: 'electric', status: 'buffer', dailyRate: 32, hourlyRate: 8, depositAmount: 150, image: 'https://images.unsplash.com/photo-1621394445346-c7b502f07206?w=600&q=80', plateNumber: 'EBK-5530', year: 2024, color: 'Sand Beige', batteryRange: 80, maxSpeed: 40, odometer: 3100, batteryHealth: 88, lastMaintenance: '2026-04-20', description: 'Fat-tire electric cruiser built for comfort on long coastal rides.' },
];

const SEED_ADDONS: Addon[] = [
  { id: 'A001', name: 'Safety Helmet', description: 'DOT/ECE certified helmet, various sizes available', icon: 'helmet', pricePerDay: 5, pricePerHour: 1.5, totalStock: 15, rented: 4 },
  { id: 'A002', name: 'Safety Lock', description: 'High-security lock for vehicle protection', icon: 'lock', pricePerDay: 3, pricePerHour: 1, totalStock: 20, rented: 6 },
];

const SEED_BOOKINGS: Booking[] = [
  { id: 'B001', vehicleId: 'V002', customerName: 'John Smith', customerEmail: 'john.smith@email.com', customerPhone: '+1 555-0102', startTime: T(8), endTime: T(18), rentalType: 'hourly', status: 'active', addons: [{ addonId: 'A001', qty: 1 }], rentalFee: 90, depositAmount: 200, depositStatus: 'held', kycVerified: true, kycDocType: "Driver's License", preRidePhotos: 3, postRidePhotos: 0, stripePaymentId: 'pi_3PxYZ8LkdIwHu7at1234abcd', stripeDepositId: 'pi_3PxYZ9LkdIwHu7at5678efgh', pickupNotes: 'Customer arrived on time. All pre-ride photos submitted.', returnNotes: '', damageReported: false, damageAmount: 0, lateFee: 0, qrScanned: true, checkedOutAt: T(8), returnedAt: null, bufferEndsAt: null },
  { id: 'B002', vehicleId: 'V003', customerName: 'Sarah Chen', customerEmail: 'sarah.chen@email.com', customerPhone: '+1 555-0189', startTime: new Date('2026-05-23T09:00:00Z').toISOString(), endTime: new Date('2026-05-24T17:00:00Z').toISOString(), rentalType: 'daily', status: 'overdue', addons: [{ addonId: 'A001', qty: 1 }], rentalFee: 55, depositAmount: 300, depositStatus: 'held', kycVerified: true, kycDocType: "Driver's License", preRidePhotos: 3, postRidePhotos: 0, stripePaymentId: 'pi_3PxAB2LkdIwHu7at9012ijkl', stripeDepositId: 'pi_3PxAB3LkdIwHu7at3456mnop', pickupNotes: 'Customer picked up vehicle on May 23.', returnNotes: '', damageReported: false, damageAmount: 0, lateFee: 0, qrScanned: true, checkedOutAt: new Date('2026-05-23T09:00:00Z').toISOString(), returnedAt: null, bufferEndsAt: null },
  { id: 'B003', vehicleId: 'V001', customerName: 'Mike Johnson', customerEmail: 'mike.j@email.com', customerPhone: '+1 555-0234', startTime: new Date('2026-05-26T10:00:00Z').toISOString(), endTime: new Date('2026-05-28T18:00:00Z').toISOString(), rentalType: 'daily', status: 'upcoming', addons: [{ addonId: 'A002', qty: 1 }], rentalFee: 70, depositAmount: 200, depositStatus: 'held', kycVerified: false, kycDocType: '', preRidePhotos: 0, postRidePhotos: 0, stripePaymentId: 'pi_3PxCD4LkdIwHu7at7890qrst', stripeDepositId: 'pi_3PxCD5LkdIwHu7at1234uvwx', pickupNotes: '', returnNotes: '', damageReported: false, damageAmount: 0, lateFee: 0, qrScanned: false, checkedOutAt: null, returnedAt: null, bufferEndsAt: null },
  { id: 'B004', vehicleId: 'V005', customerName: 'Emily Davis', customerEmail: 'emily.d@email.com', customerPhone: '+1 555-0345', startTime: new Date('2026-05-20T09:00:00Z').toISOString(), endTime: new Date('2026-05-22T17:00:00Z').toISOString(), rentalType: 'daily', status: 'completed', addons: [{ addonId: 'A001', qty: 1 }], rentalFee: 60, depositAmount: 150, depositStatus: 'voided', kycVerified: true, kycDocType: "Driver's License", preRidePhotos: 3, postRidePhotos: 3, stripePaymentId: 'pi_3PxEF6LkdIwHu7at5678yzab', stripeDepositId: 'pi_3PxEF7LkdIwHu7at9012cdef', pickupNotes: 'Clean pickup, no issues.', returnNotes: 'Returned in perfect condition. Deposit released.', damageReported: false, damageAmount: 0, lateFee: 0, qrScanned: true, checkedOutAt: new Date('2026-05-20T09:00:00Z').toISOString(), returnedAt: new Date('2026-05-22T17:00:00Z').toISOString(), bufferEndsAt: null },
  { id: 'B005', vehicleId: 'V006', customerName: 'Alex Turner', customerEmail: 'alex.t@email.com', customerPhone: '+1 555-0456', startTime: T(14), endTime: T(20), rentalType: 'hourly', status: 'active', addons: [{ addonId: 'A002', qty: 1 }], rentalFee: 42, depositAmount: 150, depositStatus: 'held', kycVerified: true, kycDocType: "Driver's License", preRidePhotos: 3, postRidePhotos: 0, stripePaymentId: 'pi_3PxGH8LkdIwHu7at3456ghij', stripeDepositId: 'pi_3PxGH9LkdIwHu7at7890klmn', pickupNotes: 'Customer satisfied with vehicle condition.', returnNotes: '', damageReported: false, damageAmount: 0, lateFee: 0, qrScanned: true, checkedOutAt: T(14), returnedAt: null, bufferEndsAt: null },
  { id: 'B006', vehicleId: 'V009', customerName: 'James Park', customerEmail: 'james.p@email.com', customerPhone: '+1 555-0567', startTime: T(8), endTime: T(13), rentalType: 'hourly', status: 'completed', addons: [], rentalFee: 40, depositAmount: 150, depositStatus: 'voided', kycVerified: true, kycDocType: "Driver's License", preRidePhotos: 3, postRidePhotos: 3, stripePaymentId: 'pi_3PxIJ0LkdIwHu7at1234opqr', stripeDepositId: 'pi_3PxIJ1LkdIwHu7at5678stuv', pickupNotes: 'Smooth pickup.', returnNotes: 'Returned on time. No damages.', damageReported: false, damageAmount: 0, lateFee: 0, qrScanned: true, checkedOutAt: T(8), returnedAt: T(13), bufferEndsAt: T(13.5) },
];

// ─── Seeding ──────────────────────────────────────────────────────────────────

async function seedIfNeeded() {
  try {
    const seeded = await kv.get('seeded');
    if (seeded) return;

    await kv.mset(
      SEED_VEHICLES.map(v => `vehicle:${v.id}`),
      SEED_VEHICLES,
    );
    await kv.mset(
      SEED_BOOKINGS.map(b => `booking:${b.id}`),
      SEED_BOOKINGS,
    );
    await kv.mset(
      SEED_ADDONS.map(a => `addon:${a.id}`),
      SEED_ADDONS,
    );
    await kv.set('seeded', true);

    console.log('Database seeded with initial data.');
  } catch (err) {
    console.log(`Seeding error: ${err}`);
  }
}

seedIfNeeded();

// ─── Health ───────────────────────────────────────────────────────────────────

app.get("/make-server-ec8c9f11/health", (c) => c.json({ status: "ok" }));

// ─── Vehicles ─────────────────────────────────────────────────────────────────

app.get("/make-server-ec8c9f11/vehicles", async (c) => {
  try {
    const vehicles = await kv.getByPrefix('vehicle:');
    return c.json(vehicles);
  } catch (err) {
    console.log(`Error fetching vehicles: ${err}`);
    return c.json({ error: `Failed to fetch vehicles: ${err}` }, 500);
  }
});

app.post("/make-server-ec8c9f11/vehicles", async (c) => {
  try {
    const vehicle: Vehicle = await c.req.json();
    if (!vehicle.id) return c.json({ error: 'Vehicle id is required' }, 400);
    await kv.set(`vehicle:${vehicle.id}`, vehicle);
    return c.json(vehicle, 201);
  } catch (err) {
    console.log(`Error creating vehicle: ${err}`);
    return c.json({ error: `Failed to create vehicle: ${err}` }, 500);
  }
});

app.put("/make-server-ec8c9f11/vehicles/:id", async (c) => {
  try {
    const id = c.req.param('id');
    const changes = await c.req.json();
    const existing = await kv.get(`vehicle:${id}`);
    if (!existing) return c.json({ error: `Vehicle ${id} not found` }, 404);
    const updated = { ...existing, ...changes };
    await kv.set(`vehicle:${id}`, updated);
    return c.json(updated);
  } catch (err) {
    console.log(`Error updating vehicle: ${err}`);
    return c.json({ error: `Failed to update vehicle: ${err}` }, 500);
  }
});

// ─── Bookings ─────────────────────────────────────────────────────────────────

app.get("/make-server-ec8c9f11/bookings", async (c) => {
  try {
    const bookings = await kv.getByPrefix('booking:');
    return c.json(bookings);
  } catch (err) {
    console.log(`Error fetching bookings: ${err}`);
    return c.json({ error: `Failed to fetch bookings: ${err}` }, 500);
  }
});

app.post("/make-server-ec8c9f11/bookings", async (c) => {
  try {
    const booking: Booking = await c.req.json();
    await kv.set(`booking:${booking.id}`, booking);
    // Mark vehicle as rented
    const vehicle = await kv.get(`vehicle:${booking.vehicleId}`);
    if (vehicle) {
      await kv.set(`vehicle:${booking.vehicleId}`, { ...vehicle, status: 'rented' });
    }
    // Increment addon rented counts
    for (const ba of booking.addons) {
      const addon = await kv.get(`addon:${ba.addonId}`);
      if (addon) {
        await kv.set(`addon:${ba.addonId}`, { ...addon, rented: addon.rented + ba.qty });
      }
    }
    return c.json(booking, 201);
  } catch (err) {
    console.log(`Error creating booking: ${err}`);
    return c.json({ error: `Failed to create booking: ${err}` }, 500);
  }
});

app.put("/make-server-ec8c9f11/bookings/:id", async (c) => {
  try {
    const id = c.req.param('id');
    const changes = await c.req.json();
    const existing = await kv.get(`booking:${id}`);
    if (!existing) return c.json({ error: `Booking ${id} not found` }, 404);
    const updated = { ...existing, ...changes };
    await kv.set(`booking:${id}`, updated);

    // Sync vehicle status based on booking lifecycle transitions
    if (changes.status === 'completed') {
      const bufferEndsAt = changes.bufferEndsAt ?? new Date(Date.now() + 30 * 60000).toISOString();
      const vehicle = await kv.get(`vehicle:${existing.vehicleId}`);
      if (vehicle) {
        await kv.set(`vehicle:${existing.vehicleId}`, { ...vehicle, status: 'buffer', bufferEndsAt });
      }
      // Decrement addon rented counts on return
      for (const ba of (existing.addons ?? [])) {
        const addon = await kv.get(`addon:${ba.addonId}`);
        if (addon) {
          await kv.set(`addon:${ba.addonId}`, { ...addon, rented: Math.max(0, addon.rented - ba.qty) });
        }
      }
    } else if (changes.status === 'cancelled') {
      const vehicle = await kv.get(`vehicle:${existing.vehicleId}`);
      if (vehicle) {
        await kv.set(`vehicle:${existing.vehicleId}`, { ...vehicle, status: 'available', bufferEndsAt: null });
      }
      // Decrement addon rented counts on cancellation
      for (const ba of (existing.addons ?? [])) {
        const addon = await kv.get(`addon:${ba.addonId}`);
        if (addon) {
          await kv.set(`addon:${ba.addonId}`, { ...addon, rented: Math.max(0, addon.rented - ba.qty) });
        }
      }
    }

    return c.json(updated);
  } catch (err) {
    console.log(`Error updating booking: ${err}`);
    return c.json({ error: `Failed to update booking: ${err}` }, 500);
  }
});

// ─── Addons ───────────────────────────────────────────────────────────────────

app.get("/make-server-ec8c9f11/addons", async (c) => {
  try {
    const addons = await kv.getByPrefix('addon:');
    return c.json(addons);
  } catch (err) {
    console.log(`Error fetching addons: ${err}`);
    return c.json({ error: `Failed to fetch addons: ${err}` }, 500);
  }
});

app.put("/make-server-ec8c9f11/addons/:id", async (c) => {
  try {
    const id = c.req.param('id');
    const changes = await c.req.json();
    const existing = await kv.get(`addon:${id}`);
    if (!existing) return c.json({ error: `Addon ${id} not found` }, 404);
    const updated = { ...existing, ...changes };
    await kv.set(`addon:${id}`, updated);
    return c.json(updated);
  } catch (err) {
    console.log(`Error updating addon: ${err}`);
    return c.json({ error: `Failed to update addon: ${err}` }, 500);
  }
});

// ─── Demo Login ───────────────────────────────────────────────────────────────
// Creates pre-confirmed demo accounts via Admin API so no email confirmation needed.

app.post("/make-server-ec8c9f11/demo-login", async (c) => {
  try {
    const { role } = await c.req.json() as { role: 'admin' | 'customer' };
    const isAdmin = role === 'admin';
    const email = isAdmin ? 'admin@rentalco.com' : 'customer@rentalco.com';
    const password = isAdmin ? 'admin1234' : 'demo1234';

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Create demo account if it doesn't exist; email_confirm skips verification
    const { error } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role },
    });

    if (error && !error.message.toLowerCase().includes('already been registered') && !error.message.toLowerCase().includes('already exists')) {
      console.log(`Demo user creation note: ${error.message}`);
    }

    return c.json({ email, password });
  } catch (err) {
    console.log(`Demo login error: ${err}`);
    return c.json({ error: String(err) }, 500);
  }
});

// ─── Reset (dev utility) ──────────────────────────────────────────────────────

app.post("/make-server-ec8c9f11/reset", async (c) => {
  try {
    await kv.del('seeded');
    // Clear existing data before re-seeding
    const vehicles = await kv.getByPrefix('vehicle:');
    const bookings = await kv.getByPrefix('booking:');
    const addons = await kv.getByPrefix('addon:');
    if (vehicles.length) await kv.mdel(SEED_VEHICLES.map(v => `vehicle:${v.id}`));
    if (bookings.length) await kv.mdel(SEED_BOOKINGS.map(b => `booking:${b.id}`));
    if (addons.length) await kv.mdel(SEED_ADDONS.map(a => `addon:${a.id}`));
    await seedIfNeeded();
    return c.json({ status: 'reset complete' });
  } catch (err) {
    console.log(`Error resetting: ${err}`);
    return c.json({ error: `Failed to reset: ${err}` }, 500);
  }
});

Deno.serve(app.fetch);
