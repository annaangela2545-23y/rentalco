"use client";

import { useState, useMemo } from 'react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { toast } from 'sonner';
import {
  Zap, Fuel, Bike, ChevronRight, ChevronLeft, X, Check, Upload,
  Clock, Calendar, ShieldCheck, CreditCard, QrCode, Star, Search,
  Smartphone, Lock, Umbrella, HardHat, Gauge, Battery, AlertCircle,
  MapPin, Package, Camera
} from 'lucide-react';
import type { Vehicle, Addon, Booking, BookingAddon } from './shared/types';

interface Props {
  vehicles: Vehicle[];
  bookings: Booking[];
  addons: Addon[];
  onAddBooking: (b: Booking) => void;
  onUpdateBooking: (id: string, changes: Partial<Booking>) => void;
  userEmail?: string;
}

type CategoryFilter = 'all' | 'scooter' | 'bicycle' | 'ebike';
type TypeFilter = 'all' | 'fuel' | 'electric' | 'manual';
type PortalTab = 'fleet' | 'mybookings' | 'inspection';

const DEMO_CUSTOMER = { name: 'Demo User', email: 'demo@rentalco.com', phone: '+1 555-0100' };

function StatusBadge({ status }: { status: Vehicle['status'] }) {
  const map = {
    available: 'bg-emerald-100 text-emerald-700',
    rented: 'bg-blue-100 text-blue-700',
    overdue: 'bg-red-100 text-red-700',
    maintenance: 'bg-amber-100 text-amber-700',
    buffer: 'bg-gray-100 text-gray-600',
  };
  const labels = { available: 'Available', rented: 'Rented', overdue: 'Overdue', maintenance: 'Maintenance', buffer: 'Preparing' };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${map[status]}`}>
      {labels[status]}
    </span>
  );
}

function AddonIcon({ icon }: { icon: string }) {
  const icons: Record<string, React.ReactNode> = {
    helmet: <HardHat size={18} />, lock: <Lock size={18} />,
    umbrella: <Umbrella size={18} />, smartphone: <Smartphone size={18} />,
  };
  return <>{icons[icon] ?? <Package size={18} />}</>;
}

function QRCodeSVG({ value }: { value: string }) {
  const seed = value.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const cells: boolean[][] = Array.from({ length: 21 }, (_, r) =>
    Array.from({ length: 21 }, (_, c) => {
      if (r < 7 && c < 7) return r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      if (r < 7 && c > 13) return r === 0 || r === 6 || c === 14 || c === 20 || (r >= 2 && r <= 4 && c >= 16 && c <= 18);
      if (r > 13 && c < 7) return r === 14 || r === 20 || c === 0 || c === 6 || (r >= 16 && r <= 18 && c >= 2 && c <= 4);
      return ((seed * (r * 23 + c * 17 + 7)) % 13) < 6;
    })
  );
  return (
    <svg viewBox="0 0 21 21" className="w-36 h-36" style={{ imageRendering: 'pixelated' }}>
      <rect width="21" height="21" fill="white" />
      {cells.flatMap((row, r) =>
        row.map((on, c) => on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#030213" /> : null)
      )}
    </svg>
  );
}

function VehicleCard({ vehicle, onBook }: {
  vehicle: Vehicle;
  onBook: () => void;
}) {
  const canBook = vehicle.status === 'available';
  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col">
      <div className="relative">
        <img src={vehicle.image} alt={vehicle.name} className="w-full h-48 object-cover" />
        <div className="absolute top-3 left-3"><StatusBadge status={vehicle.status} /></div>
        <div className="absolute top-3 right-3">
          {vehicle.type === 'electric' && (
            <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
              <Zap size={10} /> Electric
            </span>
          )}
          {vehicle.type === 'fuel' && (
            <span className="bg-orange-500 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
              <Fuel size={10} /> Gas
            </span>
          )}
          {vehicle.type === 'manual' && (
            <span className="bg-sky-500 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
              <Bike size={10} /> Manual
            </span>
          )}
        </div>
      </div>
      <div className="p-4 flex flex-col flex-1 gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-gray-900">{vehicle.name}</h3>
            <div className="flex items-center gap-0.5 text-amber-500 shrink-0">
              <Star size={12} fill="currentColor" />
              <span className="text-xs text-gray-600">4.9</span>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-1">{vehicle.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {vehicle.engineSize && (
            <div className="flex items-center gap-1.5 text-xs text-gray-600">
              <Gauge size={13} className="text-gray-400" /> {vehicle.engineSize}
            </div>
          )}
          {vehicle.batteryRange && (
            <div className="flex items-center gap-1.5 text-xs text-gray-600">
              <Battery size={13} className="text-green-500" /> {vehicle.batteryRange}km range
            </div>
          )}
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <MapPin size={13} className="text-gray-400" /> {vehicle.color}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-600">
            <Clock size={13} className="text-gray-400" /> {vehicle.year}
          </div>
        </div>

        <div className="border-t pt-3 flex items-end justify-between mt-auto">
          <div>
            <div className="flex items-baseline gap-1">
              <span className="text-xl font-semibold text-gray-900">${vehicle.dailyRate}</span>
              <span className="text-xs text-gray-500">/day</span>
            </div>
            <div className="text-xs text-gray-400">5am-5pm · ${vehicle.depositAmount} deposit</div>
          </div>
          <button
            onClick={onBook}
            disabled={!canBook}
            className={`px-4 py-2 rounded-xl text-sm transition-all ${
              canBook
                ? 'bg-[#030213] text-white hover:bg-gray-800 cursor-pointer'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            {canBook ? 'Book Now' : 'Unavailable'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface BookingFormData {
  rentalType: 'daily';
  startDate: Date | undefined;
  endDate: Date | undefined;
  addons: BookingAddon[];
  kycFront: string;
  kycBack: string;
  kycUploading: boolean;
  kycVerified: boolean;
  cardNumber: string;
  cardExpiry: string;
  cardCvc: string;
  paymentProcessing: boolean;
  paymentDone: boolean;
  confirmedBookingId: string;
}

const defaultForm = (): BookingFormData => ({
  rentalType: 'daily',
  startDate: undefined,
  endDate: undefined,
  addons: [],
  kycFront: '',
  kycBack: '',
  kycUploading: false,
  kycVerified: false,
  cardNumber: '4242 4242 4242 4242',
  cardExpiry: '12/28',
  cardCvc: '123',
  paymentProcessing: false,
  paymentDone: false,
  confirmedBookingId: '',
});

export function CustomerPortal({ vehicles, bookings, addons, onAddBooking, onUpdateBooking, userEmail }: Props) {
  const activeCustomer = {
    email: userEmail ?? DEMO_CUSTOMER.email,
    name: userEmail ? userEmail.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : DEMO_CUSTOMER.name,
    phone: DEMO_CUSTOMER.phone,
  };
  const [tab, setTab] = useState<PortalTab>('fleet');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [fleetSearch, setFleetSearch] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [bookingStep, setBookingStep] = useState(1);
  const [form, setForm] = useState<BookingFormData>(defaultForm());
  const [inspectBooking, setInspectBooking] = useState<Booking | null>(null);
  const [inspectPhotos, setInspectPhotos] = useState(0);
  const [inspectQr, setInspectQr] = useState(false);
  const [bookingStatusFilter, setBookingStatusFilter] = useState<Booking['status'] | 'all'>('all');
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);

  const filteredVehicles = useMemo(() => {
    const q = fleetSearch.toLowerCase();
    return vehicles.filter(v => {
      if (categoryFilter !== 'all' && v.category !== categoryFilter) return false;
      if (typeFilter !== 'all' && v.type !== typeFilter) return false;
      if (q && !v.name.toLowerCase().includes(q) && !v.description.toLowerCase().includes(q) && !v.color.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [vehicles, categoryFilter, typeFilter, fleetSearch]);

  // In demo mode all bookings are treated as belonging to the logged-in user.
  const myBookings = useMemo(() => [...bookings].reverse(), [bookings]);

  const patchForm = (p: Partial<BookingFormData>) => setForm(prev => ({ ...prev, ...p }));

  function computeRentalFee(v: Vehicle, f: BookingFormData): number {
    if (!f.startDate || !f.endDate) return 0;
    const days = Math.max(1, Math.ceil((f.endDate.getTime() - f.startDate.getTime()) / 86400000));
    return v.dailyRate * days;
  }

  function computeAddonFee(f: BookingFormData): number {
    const days = Math.max(1, f.startDate && f.endDate ? Math.ceil((f.endDate.getTime() - f.startDate.getTime()) / 86400000) : 1);
    return f.addons.reduce((sum, ba) => {
      const a = addons.find(x => x.id === ba.addonId);
      if (!a) return sum;
      return sum + (a.pricePerDay * days) * ba.qty;
    }, 0);
  }

  function openBooking(v: Vehicle) {
    setSelectedVehicle(v);
    setBookingStep(1);
    setForm(defaultForm());
  }

  function closeModal() {
    setSelectedVehicle(null);
    setBookingStep(1);
  }

  function canAdvanceStep1(): boolean {
    return !!(form.startDate && form.endDate && form.endDate >= form.startDate);
  }

  function handleUploadKyc(side: 'front' | 'back') {
    patchForm({ kycUploading: true });
    setTimeout(() => {
      if (side === 'front') patchForm({ kycFront: 'id_front.jpg', kycUploading: false });
      else patchForm({ kycBack: 'id_back.jpg', kycUploading: false, kycVerified: true });
    }, 1500);
  }

  function handlePay() {
    if (!selectedVehicle) return;
    patchForm({ paymentProcessing: true });
    const v = selectedVehicle;
    const rentalFee = computeRentalFee(v, form) + computeAddonFee(form);
    const id = 'B' + String(Date.now()).slice(-6);
    setTimeout(() => {
      const startDate = form.startDate ?? new Date();
      const endDate = form.endDate ?? new Date();

      const startUTC = new Date(Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate(), 5, 0, 0));
      const endUTC = new Date(Date.UTC(endDate.getFullYear(), endDate.getMonth(), endDate.getDate(), 17, 0, 0));

      const booking: Booking = {
        id,
        vehicleId: v.id,
        customerName: activeCustomer.name,
        customerEmail: activeCustomer.email,
        customerPhone: activeCustomer.phone,
        startTime: startUTC.toISOString(),
        endTime: endUTC.toISOString(),
        rentalType: 'daily',
        status: 'upcoming',
        addons: form.addons,
        rentalFee: Math.round(rentalFee * 100) / 100,
        depositAmount: v.depositAmount,
        depositStatus: 'held',
        kycVerified: form.kycVerified,
        kycDocType: "Driver's License",
        preRidePhotos: 0,
        postRidePhotos: 0,
        stripePaymentId: 'pi_demo_' + id,
        stripeDepositId: 'pi_dep_' + id,
        pickupNotes: '',
        returnNotes: '',
        damageReported: false,
        damageAmount: 0,
        lateFee: 0,
        qrScanned: false,
        checkedOutAt: null,
        returnedAt: null,
        bufferEndsAt: null,
      };
      onAddBooking(booking);
      patchForm({ paymentProcessing: false, paymentDone: true, confirmedBookingId: id });
      setBookingStep(5);
    }, 2500);
  }

  function toggleAddon(addonId: string) {
    const existing = form.addons.find(a => a.addonId === addonId);
    if (existing) {
      patchForm({ addons: form.addons.filter(a => a.addonId !== addonId) });
    } else {
      patchForm({ addons: [...form.addons, { addonId, qty: 1 }] });
    }
  }

  const rentalFee = selectedVehicle ? computeRentalFee(selectedVehicle, form) : 0;
  const addonFee = computeAddonFee(form);
  const totalFee = rentalFee + addonFee;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Portal Nav */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-6 h-14">
          <div className="flex gap-1">
            {([['fleet', 'Browse Fleet'], ['mybookings', 'My Bookings'], ['inspection', 'Pre-Ride Check']] as [PortalTab, string][]).map(([t, label]) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-lg text-sm transition-colors ${tab === t ? 'bg-gray-100 text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Fleet Tab */}
      {tab === 'fleet' && (
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Hero */}
          <div className="mb-8">
            <h1 className="text-gray-900 mb-2">Find Your Perfect Ride</h1>
            <p className="text-gray-500">Choose from our curated fleet of scooters, e-bikes, and bicycles.</p>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3 mb-8">
            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={fleetSearch}
                onChange={e => setFleetSearch(e.target.value)}
                placeholder="Search vehicles…"
                className="pl-8 pr-4 py-2 border border-gray-200 rounded-xl text-sm bg-white w-48 focus:outline-none focus:border-gray-400"
              />
            </div>

            <div className="flex gap-1 bg-white border rounded-xl p-1">
              {(['all', 'scooter', 'bicycle', 'ebike'] as CategoryFilter[]).map(c => (
                <button
                  key={c}
                  onClick={() => setCategoryFilter(c)}
                  className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${categoryFilter === c ? 'bg-[#030213] text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  {c === 'all' ? 'All Types' : c === 'ebike' ? 'E-Bike' : c.charAt(0).toUpperCase() + c.slice(1)}
                </button>
              ))}
            </div>
            <div className="flex gap-1 bg-white border rounded-xl p-1">
              {(['all', 'electric', 'fuel', 'manual'] as TypeFilter[]).map(t => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 rounded-lg text-sm capitalize transition-colors ${typeFilter === t ? 'bg-[#030213] text-white' : 'text-gray-600 hover:bg-gray-50'}`}
                >
                  {t === 'all' ? 'All Power' : t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <div className="text-sm text-gray-500">
              {filteredVehicles.filter(v => v.status === 'available').length} available
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVehicles.map(v => (
              <VehicleCard
                key={v.id}
                vehicle={v}
                onBook={() => openBooking(v)}
              />
            ))}
          </div>
          {filteredVehicles.length === 0 && (
            <div className="text-center py-20 text-gray-400">No vehicles match your filters.</div>
          )}
        </div>
      )}

      {/* My Bookings Tab */}
      {tab === 'mybookings' && (() => {
        const statusFilter = bookingStatusFilter;
        const setStatusFilter = setBookingStatusFilter;
        const filtered = statusFilter === 'all' ? myBookings : myBookings.filter(b => b.status === statusFilter);

        const statusColors: Record<string, string> = {
          upcoming: 'bg-blue-50 border-blue-200 text-blue-700',
          active: 'bg-emerald-50 border-emerald-200 text-emerald-700',
          overdue: 'bg-red-50 border-red-200 text-red-700',
          completed: 'bg-gray-50 border-gray-200 text-gray-600',
          cancelled: 'bg-gray-50 border-gray-200 text-gray-400',
        };

        const depositLabel: Record<string, string> = {
          held: '🔒 Deposit held',
          voided: '✅ Deposit released',
          captured: '⚠️ Deposit charged',
        };

        return (
          <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <h2 className="text-gray-900">My Bookings</h2>
              <div className="flex gap-1 bg-white border rounded-xl p-1 flex-wrap">
                {(['all', 'upcoming', 'active', 'overdue', 'completed', 'cancelled'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-colors ${statusFilter === s ? 'bg-[#030213] text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                  >
                    {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 && (
              <div className="text-center py-20 text-gray-400">
                {myBookings.length === 0
                  ? 'No bookings yet. Browse the fleet to get started.'
                  : 'No bookings match this filter.'}
              </div>
            )}
            {filtered.length > 0 && (
              <div className="flex flex-col gap-4">
                {filtered.map(b => {
                  const v = vehicles.find(x => x.id === b.vehicleId);
                  return (
                    <div key={b.id} className={`bg-white rounded-2xl border overflow-hidden ${b.status === 'overdue' ? 'border-red-300' : ''}`}>
                      <div
                        className="flex gap-4 p-5 cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => setDetailBooking(b)}
                      >
                        {v && <img src={v.image} alt={v.name} className="w-24 h-20 rounded-xl object-cover shrink-0 hidden sm:block" />}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-gray-900">{v?.name ?? b.vehicleId}</p>
                              <p className="text-xs text-gray-400 mt-0.5 font-mono">{b.id} · {b.rentalType} rental</p>
                            </div>
                            <span className={`text-xs px-2.5 py-1 rounded-full border shrink-0 capitalize ${statusColors[b.status]}`}>
                              {b.status}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5 text-xs text-gray-500">
                            <span className="flex items-center gap-1.5">
                              <Calendar size={11} />
                              {new Date(b.startTime).toLocaleDateString()} – {new Date(b.endTime).toLocaleDateString()}
                            </span>
                            <span className="flex items-center gap-1.5">
                              <CreditCard size={11} />
                              ${b.rentalFee} charged
                            </span>
                            <span className="flex items-center gap-1.5 col-span-2 sm:col-span-1">
                              {depositLabel[b.depositStatus]}
                            </span>
                            {b.kycVerified ? (
                              <span className="flex items-center gap-1.5 text-emerald-600 col-span-2 sm:col-span-1">
                                <ShieldCheck size={11} /> KYC Verified
                              </span>
                            ) : (
                              <span className="flex items-center gap-1.5 text-amber-600 col-span-2 sm:col-span-1">
                                <AlertCircle size={11} /> KYC Pending — upload before pickup
                              </span>
                            )}
                            {b.lateFee > 0 && (
                              <span className="flex items-center gap-1.5 text-amber-600 col-span-2 sm:col-span-1">
                                ⏰ Late fee: ${b.lateFee} charged
                              </span>
                            )}
                            {b.damageReported && (
                              <span className="flex items-center gap-1.5 text-red-600 col-span-2 sm:col-span-1">
                                ⚠️ Damage: ${b.damageAmount} charged
                              </span>
                            )}
                          </div>

                          {b.returnNotes && (
                            <p className="mt-2 text-xs text-gray-400 italic">"{b.returnNotes}"</p>
                          )}

                          <div className="mt-3 flex flex-wrap gap-2" onClick={e => e.stopPropagation()}>
                            {(b.status === 'upcoming' || b.status === 'active') && (
                              <button
                                onClick={() => { setInspectBooking(b); setTab('inspection'); setInspectPhotos(0); setInspectQr(false); }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#030213] text-white rounded-lg text-xs"
                              >
                                <Camera size={11} /> Pre-Ride Inspection
                              </button>
                            )}
                            {b.status === 'upcoming' && (
                              <button
                                onClick={() => {
                                  onUpdateBooking(b.id, { status: 'cancelled' });
                                  toast.success(`Booking ${b.id} cancelled. Deposit will be released within 3–5 business days.`);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg text-xs transition-colors"
                              >
                                <X size={11} /> Cancel Booking
                              </button>
                            )}
                            {b.status === 'completed' && (
                              <button
                                onClick={() => toast.info(`Receipt for ${b.id} would be downloaded as PDF.`)}
                                className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs text-gray-600 hover:bg-gray-50"
                              >
                                📄 Download Receipt
                              </button>
                            )}
                            <button
                              onClick={() => setDetailBooking(b)}
                              className="flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs text-gray-600 hover:bg-gray-50 ml-auto"
                            >
                              <ChevronRight size={11} /> Details
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Progress bar for active rentals */}
                      {(b.status === 'active' || b.status === 'overdue') && (() => {
                        const start = new Date(b.startTime).getTime();
                        const end = new Date(b.endTime).getTime();
                        const now = Date.now();
                        const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
                        return (
                          <div className="px-5 pb-4">
                            <div className="flex justify-between text-xs text-gray-400 mb-1">
                              <span>{new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              <span className={b.status === 'overdue' ? 'text-red-500' : ''}>
                                {b.status === 'overdue' ? '⚠ Overdue' : `Due ${new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                              </span>
                            </div>
                            <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${b.status === 'overdue' ? 'bg-red-400' : 'bg-emerald-400'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* Pre-Ride Inspection Tab */}
      {tab === 'inspection' && (
        <div className="max-w-2xl mx-auto px-4 py-8">
          <h2 className="text-gray-900 mb-2">Pre-Ride Inspection</h2>
          <p className="text-gray-500 mb-6">Scan your vehicle's QR code and upload condition photos before departing.</p>

          {!inspectBooking ? (
            <div className="bg-white rounded-2xl border p-6 text-center text-gray-400">
              <QrCode size={48} className="mx-auto mb-3 text-gray-300" />
              <p>Select a booking from <button className="text-[#030213] underline" onClick={() => setTab('mybookings')}>My Bookings</button> to begin inspection.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* Booking info */}
              <div className="bg-white rounded-2xl border p-5">
                <p className="text-gray-900">{vehicles.find(v => v.id === inspectBooking.vehicleId)?.name}</p>
                <p className="text-xs text-gray-500 mt-1">Booking {inspectBooking.id} · {new Date(inspectBooking.startTime).toLocaleString()}</p>
              </div>

              {/* Step 1: QR Scan */}
              <div className={`bg-white rounded-2xl border p-5 ${inspectQr ? 'border-emerald-300' : ''}`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="flex items-center gap-2"><QrCode size={18} /> Scan Vehicle QR Code</h3>
                  {inspectQr && <Check size={18} className="text-emerald-500" />}
                </div>
                {!inspectQr ? (
                  <div className="flex flex-col items-center gap-4">
                    <QRCodeSVG value={inspectBooking.vehicleId} />
                    <button
                      onClick={() => setInspectQr(true)}
                      className="px-6 py-2.5 bg-[#030213] text-white rounded-xl text-sm"
                    >
                      Simulate QR Scan
                    </button>
                    <p className="text-xs text-gray-400">Point your camera at the QR code on the vehicle dashboard</p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-600">
                    <Check size={16} /> Vehicle {inspectBooking.vehicleId} confirmed
                  </div>
                )}
              </div>

              {/* Step 2: Photos */}
              <div className={`bg-white rounded-2xl border p-5 ${inspectPhotos >= 3 ? 'border-emerald-300' : ''}`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="flex items-center gap-2"><Camera size={18} /> Upload Condition Photos</h3>
                  <span className="text-sm text-gray-500">{inspectPhotos}/3</span>
                </div>
                <p className="text-xs text-gray-500 mb-4">Take clear photos of the front, rear, and each side of the vehicle.</p>
                <div className="grid grid-cols-3 gap-3">
                  {['Front', 'Rear', 'Left Side'].map((label, i) => (
                    <button
                      key={label}
                      onClick={() => {
                        if (inspectPhotos < i + 1) {
                          setTimeout(() => setInspectPhotos(i + 1), 800);
                        }
                      }}
                      className={`aspect-square rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 text-xs transition-all ${
                        inspectPhotos > i ? 'border-emerald-400 bg-emerald-50 text-emerald-600' : 'border-gray-200 text-gray-400 hover:border-gray-300'
                      }`}
                    >
                      {inspectPhotos > i ? <Check size={20} /> : <Camera size={20} />}
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit */}
              {inspectQr && inspectPhotos >= 3 && (
                <button
                  onClick={() => {
                    onUpdateBooking(inspectBooking.id, { preRidePhotos: 3, qrScanned: true });
                    toast.success('Pre-ride inspection complete! You\'re all set to ride.');
                    setInspectBooking(null);
                    setTab('mybookings');
                  }}
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl"
                >
                  <Check size={16} className="inline mr-2" /> Complete Inspection & Ride
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Booking Modal */}
      {selectedVehicle && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-2xl sm:rounded-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white z-10">
              <div>
                <p className="text-gray-900">{selectedVehicle.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  {[1,2,3,4,5].map(s => (
                    <div key={s} className={`h-1.5 rounded-full transition-all ${s <= bookingStep ? 'bg-[#030213] w-8' : 'bg-gray-200 w-4'}`} />
                  ))}
                  <span className="text-xs text-gray-400 ml-1">Step {bookingStep}/5</span>
                </div>
              </div>
              <button onClick={closeModal} className="p-2 rounded-lg hover:bg-gray-100"><X size={18} /></button>
            </div>

            {/* Step 1: Dates */}
            {bookingStep === 1 && (
              <div className="p-5">
                <h3 className="mb-2 flex items-center gap-2"><Calendar size={18} /> Choose Your Rental Period</h3>
                <p className="text-xs text-gray-500 mb-4">Daily rentals: 5:00 AM pickup - 5:00 PM return. Late returns incur fees: $5 for 1hr, $10 for 2+ hrs.</p>

                <div className="flex justify-center">
                  <DayPicker
                    mode="range"
                    selected={{ from: form.startDate, to: form.endDate }}
                    onSelect={(r) => patchForm({ startDate: r?.from, endDate: r?.to ?? r?.from })}
                    disabled={{ before: new Date() }}
                    className="border rounded-xl p-3"
                  />
                </div>

                {form.startDate && (
                  <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm">
                    <p className="text-gray-900 font-medium mb-1">{Math.max(1, Math.ceil(((form.endDate ?? form.startDate).getTime() - form.startDate.getTime()) / 86400000))} day(s)</p>
                    <p className="text-xs text-gray-600">Pickup: {form.startDate.toLocaleDateString()} at 5:00 AM</p>
                    <p className="text-xs text-gray-600">Return: {(form.endDate ?? form.startDate).toLocaleDateString()} by 5:00 PM</p>
                    <p className="text-gray-900 mt-2">Rental fee: <span className="font-semibold">${computeRentalFee(selectedVehicle, form)}</span></p>
                  </div>
                )}

                <div className="flex justify-end mt-6">
                  <button
                    onClick={() => setBookingStep(2)}
                    disabled={!canAdvanceStep1()}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm ${canAdvanceStep1() ? 'bg-[#030213] text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                  >
                    Continue <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2: Add-ons */}
            {bookingStep === 2 && (
              <div className="p-5">
                <h3 className="mb-1 flex items-center gap-2"><Package size={18} /> Safety Equipment</h3>
                <p className="text-xs text-gray-500 mb-5">Select helmets and locks for your rental.</p>
                <div className="flex flex-col gap-3">
                  {addons.map(a => {
                    const available = a.totalStock - a.rented;
                    const selected = form.addons.some(x => x.addonId === a.id);
                    const price = `$${a.pricePerDay}/day`;
                    return (
                      <button
                        key={a.id}
                        onClick={() => available > 0 && toggleAddon(a.id)}
                        disabled={available === 0}
                        className={`flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                          selected ? 'border-[#030213] bg-gray-50' : available === 0 ? 'border-gray-100 opacity-50' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${selected ? 'bg-[#030213] text-white' : 'bg-gray-100 text-gray-500'}`}>
                          <AddonIcon icon={a.icon} />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm text-gray-900">{a.name}</p>
                          <p className="text-xs text-gray-500">{a.description}</p>
                          <p className="text-xs text-gray-400 mt-0.5">{available} available</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-900">+{price}</p>
                          {selected && <Check size={16} className="text-emerald-500 ml-auto mt-1" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {addonFee > 0 && (
                  <div className="mt-4 p-3 bg-gray-50 rounded-xl text-sm text-gray-600">
                    Add-ons: <span className="text-gray-900">+${addonFee.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between mt-6">
                  <button onClick={() => setBookingStep(1)} className="flex items-center gap-1 px-4 py-2.5 rounded-xl text-sm text-gray-600 border"><ChevronLeft size={16} /> Back</button>
                  <button onClick={() => setBookingStep(3)} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm bg-[#030213] text-white">Continue <ChevronRight size={16} /></button>
                </div>
              </div>
            )}

            {/* Step 3: KYC */}
            {bookingStep === 3 && (
              <div className="p-5">
                <h3 className="mb-1 flex items-center gap-2"><ShieldCheck size={18} /> Identity Verification</h3>
                <p className="text-xs text-gray-500 mb-5">Upload your Driver's License. Your data is encrypted and deleted after the rental concludes.</p>

                <div className="grid grid-cols-2 gap-4 mb-4">
                  {[
                    { side: 'front' as const, label: 'Front Side', done: !!form.kycFront },
                    { side: 'back' as const, label: 'Back Side', done: !!form.kycBack },
                  ].map(({ side, label, done }) => (
                    <div key={side} className={`border-2 border-dashed rounded-xl p-5 flex flex-col items-center gap-3 transition-colors ${done ? 'border-emerald-400 bg-emerald-50' : 'border-gray-200'}`}>
                      {done ? (
                        <>
                          <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
                            <Check size={22} className="text-emerald-600" />
                          </div>
                          <p className="text-xs text-emerald-600 text-center">{label} uploaded</p>
                        </>
                      ) : (
                        <>
                          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                            <Upload size={20} className="text-gray-400" />
                          </div>
                          <p className="text-xs text-gray-500 text-center">{label}</p>
                          <button
                            onClick={() => handleUploadKyc(side)}
                            disabled={form.kycUploading}
                            className="px-3 py-1.5 bg-[#030213] text-white rounded-lg text-xs disabled:opacity-50"
                          >
                            {form.kycUploading ? 'Uploading…' : 'Upload'}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>

                {form.kycVerified && (
                  <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-700">
                    <ShieldCheck size={16} /> Identity verified successfully
                  </div>
                )}

                <div className="flex justify-between mt-6">
                  <button onClick={() => setBookingStep(2)} className="flex items-center gap-1 px-4 py-2.5 rounded-xl text-sm text-gray-600 border"><ChevronLeft size={16} /> Back</button>
                  <button
                    onClick={() => setBookingStep(4)}
                    disabled={!form.kycVerified}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm ${form.kycVerified ? 'bg-[#030213] text-white' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                  >
                    Continue <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Payment */}
            {bookingStep === 4 && (
              <div className="p-5">
                <h3 className="mb-1 flex items-center gap-2"><CreditCard size={18} /> Secure Checkout</h3>
                <p className="text-xs text-gray-500 mb-5">Powered by Stripe. Your rental fee is charged now; the deposit is held as an authorization.</p>

                {/* Order summary */}
                <div className="bg-gray-50 rounded-xl p-4 mb-5 flex flex-col gap-2 text-sm">
                  <div className="flex justify-between"><span className="text-gray-600">Vehicle rental</span><span>${rentalFee.toFixed(2)}</span></div>
                  {addonFee > 0 && <div className="flex justify-between"><span className="text-gray-600">Add-ons</span><span>+${addonFee.toFixed(2)}</span></div>}
                  <div className="border-t pt-2 flex justify-between text-gray-900"><span>Rental total charged now</span><span>${totalFee.toFixed(2)}</span></div>
                  <div className="flex justify-between text-gray-500 text-xs"><span>Security deposit (auth hold, not charged)</span><span>${selectedVehicle.depositAmount}.00</span></div>
                </div>

                {/* Mock Stripe form */}
                <div className="border rounded-xl p-4 mb-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="h-5 w-8 bg-blue-600 rounded text-white text-xs flex items-center justify-center">S</div>
                    <span className="text-xs text-gray-500">Stripe Secure Payment</span>
                    <ShieldCheck size={12} className="text-emerald-500 ml-auto" />
                  </div>
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="text-xs text-gray-500 mb-1 block">Card Number</label>
                      <div className="border rounded-lg px-3 py-2 text-sm text-gray-900 bg-gray-50">{form.cardNumber}</div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">Expiry</label>
                        <div className="border rounded-lg px-3 py-2 text-sm text-gray-900 bg-gray-50">{form.cardExpiry}</div>
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 mb-1 block">CVC</label>
                        <div className="border rounded-lg px-3 py-2 text-sm text-gray-900 bg-gray-50">{form.cardCvc}</div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-between">
                  <button onClick={() => setBookingStep(3)} className="flex items-center gap-1 px-4 py-2.5 rounded-xl text-sm text-gray-600 border"><ChevronLeft size={16} /> Back</button>
                  <button
                    onClick={handlePay}
                    disabled={form.paymentProcessing}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm bg-emerald-600 text-white disabled:opacity-70"
                  >
                    {form.paymentProcessing ? (
                      <><span className="animate-spin">⏳</span> Processing…</>
                    ) : (
                      <><CreditCard size={16} /> Pay ${totalFee.toFixed(2)}</>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Step 5: Confirmation */}
            {bookingStep === 5 && (
              <div className="p-5 text-center">
                <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Check size={28} className="text-emerald-600" />
                </div>
                <h3 className="text-gray-900 mb-1">Booking Confirmed!</h3>
                <p className="text-sm text-gray-500 mb-6">A confirmation has been sent to {activeCustomer.email}</p>

                <div className="bg-gray-50 rounded-2xl p-6 mb-6">
                  <p className="text-xs text-gray-500 mb-3">Scan this QR code at the vehicle</p>
                  <div className="flex justify-center mb-3">
                    <QRCodeSVG value={form.confirmedBookingId || 'DEMO'} />
                  </div>
                  <p className="text-gray-900 font-mono text-sm">{form.confirmedBookingId}</p>
                </div>

                <div className="text-left bg-blue-50 rounded-xl p-4 mb-6">
                  <p className="text-sm text-blue-800 flex items-center gap-2 mb-2"><MapPin size={14} /> Pickup Instructions</p>
                  <p className="text-xs text-blue-700">Head to our shop at 123 Coastal Ave. Show your QR code to our staff, upload 3 condition photos via the Pre-Ride tab, then ride!</p>
                </div>

                <button
                  onClick={() => { closeModal(); setTab('mybookings'); toast.success('Booking added to My Bookings!'); }}
                  className="w-full py-3 bg-[#030213] text-white rounded-xl text-sm"
                >
                  View My Bookings
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Booking Detail Modal */}
      {detailBooking && (() => {
        const b = detailBooking;
        const v = vehicles.find(x => x.id === b.vehicleId);
        const addonTotal = b.addons.reduce((sum, ba) => {
          const a = addons.find(x => x.id === ba.addonId);
          if (!a) return sum;
          const days = Math.max(1, Math.ceil((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 86400000));
          return sum + a.pricePerDay * days * ba.qty;
        }, 0);
        const grandTotal = b.rentalFee + (b.lateFee ?? 0) + (b.damageAmount ?? 0);

        const statusColors: Record<string, string> = {
          upcoming: 'bg-blue-50 border-blue-200 text-blue-700',
          active: 'bg-emerald-50 border-emerald-200 text-emerald-700',
          overdue: 'bg-red-50 border-red-200 text-red-700',
          completed: 'bg-gray-50 border-gray-200 text-gray-600',
          cancelled: 'bg-gray-50 border-gray-200 text-gray-400',
        };

        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setDetailBooking(null)}>
            <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              {/* Hero image */}
              {v && <img src={v.image} alt={v.name} className="w-full h-44 object-cover sm:rounded-t-2xl" />}

              <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-gray-900">{v?.name ?? b.vehicleId}</h3>
                    <p className="text-xs text-gray-400 font-mono mt-0.5">{b.id}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2.5 py-1 rounded-full border capitalize ${statusColors[b.status]}`}>{b.status}</span>
                    <button onClick={() => setDetailBooking(null)} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={16} /></button>
                  </div>
                </div>

                {/* Overdue warning */}
                {b.status === 'overdue' && (
                  <div className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2 text-sm text-red-700">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>This rental is overdue. Please return the vehicle immediately to avoid additional charges.</span>
                  </div>
                )}

                {/* Dates */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 mb-0.5">Pickup</p>
                    <p className="text-sm text-gray-900">{new Date(b.startTime).toLocaleDateString()}</p>
                    <p className="text-xs text-gray-500">at 5:00 AM</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 mb-0.5">Return by</p>
                    <p className="text-sm text-gray-900">{new Date(b.endTime).toLocaleDateString()}</p>
                    <p className="text-xs text-gray-500">by 5:00 PM</p>
                  </div>
                </div>

                {/* Payment breakdown */}
                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                  <p className="text-xs text-gray-500 mb-3">Payment Summary</p>
                  <div className="flex flex-col gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Vehicle rental ({Math.max(1, Math.ceil((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 86400000))} day{Math.max(1, Math.ceil((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 86400000)) !== 1 ? 's' : ''})</span>
                      <span className="text-gray-900">${(b.rentalFee - addonTotal).toFixed(2)}</span>
                    </div>
                    {b.addons.length > 0 && b.addons.map(ba => {
                      const a = addons.find(x => x.id === ba.addonId);
                      if (!a) return null;
                      const days = Math.max(1, Math.ceil((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 86400000));
                      return (
                        <div key={ba.addonId} className="flex justify-between text-gray-600">
                          <span>{a.name} ×{ba.qty}</span>
                          <span>+${(a.pricePerDay * days * ba.qty).toFixed(2)}</span>
                        </div>
                      );
                    })}
                    {b.lateFee > 0 && (
                      <div className="flex justify-between text-amber-700">
                        <span>⏰ Late return fee</span>
                        <span>+${b.lateFee.toFixed(2)}</span>
                      </div>
                    )}
                    {b.damageAmount > 0 && (
                      <div className="flex justify-between text-red-700">
                        <span>⚠️ Damage charge</span>
                        <span>+${b.damageAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="border-t pt-2 flex justify-between text-gray-900">
                      <span>Total charged</span>
                      <span>${grandTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Security deposit</span>
                      <span className={b.depositStatus === 'held' ? 'text-blue-600' : b.depositStatus === 'voided' ? 'text-emerald-600' : 'text-red-600'}>
                        ${b.depositAmount} {b.depositStatus === 'held' ? '(held)' : b.depositStatus === 'voided' ? '(released)' : '(charged)'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status checks */}
                <div className="grid grid-cols-3 gap-3 mb-4 text-center">
                  <div className={`rounded-xl p-3 ${b.kycVerified ? 'bg-emerald-50' : 'bg-amber-50'}`}>
                    <div className={`w-7 h-7 rounded-full mx-auto mb-1.5 flex items-center justify-center ${b.kycVerified ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'}`}>
                      <ShieldCheck size={14} />
                    </div>
                    <p className="text-xs text-gray-500">KYC</p>
                    <p className={`text-xs mt-0.5 ${b.kycVerified ? 'text-emerald-700' : 'text-amber-700'}`}>{b.kycVerified ? 'Verified' : 'Pending'}</p>
                  </div>
                  <div className={`rounded-xl p-3 ${b.preRidePhotos >= 3 ? 'bg-emerald-50' : 'bg-gray-50'}`}>
                    <div className={`w-7 h-7 rounded-full mx-auto mb-1.5 flex items-center justify-center ${b.preRidePhotos >= 3 ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                      <Camera size={14} />
                    </div>
                    <p className="text-xs text-gray-500">Photos</p>
                    <p className={`text-xs mt-0.5 ${b.preRidePhotos >= 3 ? 'text-emerald-700' : 'text-gray-500'}`}>{b.preRidePhotos}/3</p>
                  </div>
                  <div className={`rounded-xl p-3 ${b.qrScanned ? 'bg-emerald-50' : 'bg-gray-50'}`}>
                    <div className={`w-7 h-7 rounded-full mx-auto mb-1.5 flex items-center justify-center ${b.qrScanned ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                      <QrCode size={14} />
                    </div>
                    <p className="text-xs text-gray-500">QR Scan</p>
                    <p className={`text-xs mt-0.5 ${b.qrScanned ? 'text-emerald-700' : 'text-gray-500'}`}>{b.qrScanned ? 'Done' : 'Pending'}</p>
                  </div>
                </div>

                {b.returnNotes && (
                  <div className="bg-gray-50 rounded-xl p-3 mb-4">
                    <p className="text-xs text-gray-500 mb-1">Return Notes</p>
                    <p className="text-sm text-gray-700 italic">"{b.returnNotes}"</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  {(b.status === 'upcoming' || b.status === 'active') && (
                    <button
                      onClick={() => { setDetailBooking(null); setInspectBooking(b); setTab('inspection'); setInspectPhotos(0); setInspectQr(false); }}
                      className="flex-1 py-2.5 bg-[#030213] text-white rounded-xl text-sm flex items-center justify-center gap-2"
                    >
                      <Camera size={15} /> Pre-Ride Check
                    </button>
                  )}
                  {b.status === 'completed' && (
                    <button
                      onClick={() => toast.info(`Receipt for ${b.id} would be downloaded as PDF.`)}
                      className="flex-1 py-2.5 border rounded-xl text-sm text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-2"
                    >
                      📄 Download Receipt
                    </button>
                  )}
                  <button
                    onClick={() => setDetailBooking(null)}
                    className="px-5 py-2.5 border rounded-xl text-sm text-gray-600 hover:bg-gray-50"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
