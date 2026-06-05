export type VehicleCategory = 'scooter' | 'bicycle' | 'ebike';
export type VehicleType = 'fuel' | 'electric' | 'manual';
export type VehicleStatus = 'available' | 'rented' | 'overdue' | 'maintenance' | 'buffer';
export type BookingStatus = 'upcoming' | 'active' | 'overdue' | 'completed' | 'cancelled';
export type DepositStatus = 'held' | 'captured' | 'voided';

export interface MaintenanceRecord {
  id: string;
  date: string;
  type: string;
  cost: number;
  notes: string;
  performedBy?: string;
}

export interface Vehicle {
  id: string;
  name: string;
  category: VehicleCategory;
  type: VehicleType;
  status: VehicleStatus;
  dailyRate: number;
  hourlyRate: number;
  depositAmount: number;
  image: string;
  plateNumber: string;
  year: number;
  color: string;
  engineSize?: string;
  batteryRange?: number;
  maxSpeed: number;
  odometer: number;
  batteryHealth?: number;
  lastMaintenance: string;
  description: string;
  bufferEndsAt?: string | null;
  maintenanceLog?: MaintenanceRecord[];
}

export interface Addon {
  id: string;
  name: string;
  description: string;
  icon: string;
  pricePerDay: number;
  pricePerHour: number;
  totalStock: number;
  rented: number;
}

export interface BookingAddon {
  addonId: string;
  qty: number;
}

export interface Booking {
  id: string;
  vehicleId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  startTime: string;
  endTime: string;
  rentalType: 'hourly' | 'daily';
  status: BookingStatus;
  addons: BookingAddon[];
  rentalFee: number;
  depositAmount: number;
  depositStatus: DepositStatus;
  kycVerified: boolean;
  kycDocType: string;
  preRidePhotos: number;
  postRidePhotos: number;
  stripePaymentId: string;
  stripeDepositId: string;
  pickupNotes: string;
  returnNotes: string;
  damageReported: boolean;
  damageAmount: number;
  lateFee: number;
  qrScanned: boolean;
  checkedOutAt: string | null;
  returnedAt: string | null;
  bufferEndsAt: string | null;
  adminNotes?: string;
}
