"use client";

import { useState, useMemo, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import {
  LayoutDashboard, Truck, CalendarDays, Users, ArrowLeftRight, BarChart3,
  AlertTriangle, Wrench, CheckCircle2, Clock, Battery, Gauge, X,
  ChevronRight, Shield, Camera, DollarSign, Package, Zap, Fuel, Bike,
  TrendingUp, ArrowUpRight, Search, Eye, XCircle, RefreshCw, Phone, Mail,
  Plus, ImageIcon, Loader2, RotateCcw, CalendarCheck, CalendarX,
  Activity, ChevronLeft, Upload, Link, Trash2, Pencil
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import type { Vehicle, Booking, Addon, VehicleCategory, VehicleType } from './shared/types';

interface Props {
  vehicles: Vehicle[];
  bookings: Booking[];
  addons: Addon[];
  onAddVehicle: (v: Vehicle) => Promise<void>;
  onAddAddon?: (addon: Addon) => Promise<void>;
  onUpdateVehicle: (id: string, changes: Partial<Vehicle>) => Promise<void>;
  onDeleteVehicle?: (id: string) => void;
  onUpdateBooking: (id: string, changes: Partial<Booking>) => void;
  onUpdateAddon?: (id: string, changes: Partial<Addon>) => void;
  onRefresh: () => void;
  apiUrl?: string;
  apiHeaders?: Record<string, string>;
}

// ─── Add Vehicle Modal ────────────────────────────────────────────────────────

interface VehicleForm {
  name: string;
  category: VehicleCategory;
  type: VehicleType;
  year: string;
  color: string;
  plateNumber: string;
  engineSize: string;
  batteryRange: string;
  maxSpeed: string;
  dailyRate: string;
  hourlyRate: string;
  depositAmount: string;
  image: string;
  description: string;
  odometer: string;
  batteryHealth: string;
}

const emptyForm = (): VehicleForm => ({
  name: '', category: 'scooter', type: 'fuel', year: '2024', color: '',
  plateNumber: '', engineSize: '', batteryRange: '', maxSpeed: '',
  dailyRate: '', hourlyRate: '', depositAmount: '', image: '',
  description: '', odometer: '0', batteryHealth: '',
});

interface AddonForm {
  name: string;
  description: string;
  icon: string;
  pricePerDay: string;
  pricePerHour: string;
  totalStock: string;
}

const emptyAddonForm = (): AddonForm => ({
  name: '',
  description: '',
  icon: 'package',
  pricePerDay: '',
  pricePerHour: '',
  totalStock: '1',
});

const ADDON_ICON_OPTIONS = [
  { value: 'helmet', label: 'Helmet' },
  { value: 'lock', label: 'Lock' },
  { value: 'umbrella', label: 'Umbrella' },
  { value: 'smartphone', label: 'Smartphone' },
  { value: 'package', label: 'Package' },
];

function ModalField({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs text-gray-500 mb-1.5 block">
        {label}{error && <span className="text-red-500 ml-1">{error}</span>}
      </label>
      {children}
    </div>
  );
}

const CATEGORY_DEFAULTS: Record<string, string> = {
  scooter: 'https://images.unsplash.com/photo-1554223789-df81106a45ed?w=600&q=80',
  ebike: 'https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=600&q=80',
  bicycle: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=600&q=80',
};

function AddVehicleModal({ onClose, onSave, existingCount }: {
  onClose: () => void;
  onSave: (v: Vehicle) => Promise<void>;
  existingCount: number;
}) {
  const [form, setForm] = useState<VehicleForm>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof VehicleForm, string>>>({});
  const [imageTab, setImageTab] = useState<'upload' | 'url'>('upload');
  const [uploadPreview, setUploadPreview] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pf = (p: Partial<VehicleForm>) => setForm(prev => ({ ...prev, ...p }));

  const isElectric = form.type === 'electric';
  const isFuel = form.type === 'fuel';

  const effectiveImage = uploadPreview || form.image.trim() || CATEGORY_DEFAULTS[form.category];

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5 MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      const dataUrl = ev.target?.result as string;
      setUploadPreview(dataUrl);
      pf({ image: '' });
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    setUploadPreview('');
    pf({ image: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validate(): boolean {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = 'Required';
    if (!form.color.trim()) e.color = 'Required';
    if (!form.plateNumber.trim()) e.plateNumber = 'Required';
    if (!form.description.trim()) e.description = 'Required';
    if (!form.dailyRate || isNaN(+form.dailyRate) || +form.dailyRate <= 0) e.dailyRate = 'Must be > 0';
    if (!form.hourlyRate || isNaN(+form.hourlyRate) || +form.hourlyRate <= 0) e.hourlyRate = 'Must be > 0';
    if (!form.depositAmount || isNaN(+form.depositAmount) || +form.depositAmount <= 0) e.depositAmount = 'Must be > 0';
    if (isFuel && !form.engineSize.trim()) e.engineSize = 'Required for fuel vehicles';
    if (isElectric && (!form.batteryRange || isNaN(+form.batteryRange))) e.batteryRange = 'Required for electric vehicles';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    const newId = `V${String(existingCount + 1).padStart(3, '0')}`;
    const vehicle: Vehicle = {
      id: newId,
      name: form.name.trim(),
      category: form.category,
      type: form.type,
      status: 'available',
      dailyRate: +form.dailyRate,
      hourlyRate: +form.hourlyRate,
      depositAmount: +form.depositAmount,
      image: uploadPreview || form.image.trim() || CATEGORY_DEFAULTS[form.category],
      plateNumber: form.plateNumber.trim().toUpperCase(),
      year: +form.year,
      color: form.color.trim(),
      engineSize: isFuel ? form.engineSize.trim() : undefined,
      batteryRange: isElectric && form.batteryRange ? +form.batteryRange : undefined,
      maxSpeed: form.maxSpeed ? +form.maxSpeed : 0,
      odometer: +form.odometer || 0,
      batteryHealth: isElectric && form.batteryHealth ? +form.batteryHealth : undefined,
      lastMaintenance: new Date().toISOString().split('T')[0],
      description: form.description.trim(),
    };
    try {
      await onSave(vehicle);
      onClose();
    } catch (err) {
      toast.error(`Failed to add vehicle: ${String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const fc = (k: keyof VehicleForm, v: string) => { pf({ [k]: v }); setErrors(p => ({ ...p, [k]: undefined })); };
  const inp = (id: keyof VehicleForm) => `w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400 ${errors[id] ? 'border-red-300' : 'border-gray-200'}`;
  const sel = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400";

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <div>
            <h3 className="text-gray-900">Add New Vehicle</h3>
            <p className="text-xs text-gray-500 mt-0.5">New vehicle will be immediately available for booking</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
        </div>

        <div className="overflow-y-auto p-6 flex flex-col gap-5">
          {/* Basic info */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Basic Information</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <ModalField label="Vehicle Name" error={errors.name}>
                  <input value={form.name} onChange={e => fc('name', e.target.value)} className={inp('name')} placeholder="e.g. Honda PCX 125" />
                </ModalField>
              </div>
              <ModalField label="Category">
                <select value={form.category} onChange={e => pf({ category: e.target.value as any })} className={sel}>
                  <option value="scooter">🛵 Scooter</option>
                  <option value="ebike">⚡ E-Bike</option>
                  <option value="bicycle">🚲 Bicycle</option>
                </select>
              </ModalField>
              <ModalField label="Power Type">
                <select value={form.type} onChange={e => pf({ type: e.target.value as any })} className={sel}>
                  <option value="fuel">⛽ Gas / Fuel</option>
                  <option value="electric">🔋 Electric</option>
                  <option value="manual">🦵 Manual</option>
                </select>
              </ModalField>
              <ModalField label="Year">
                <input type="number" min="2010" max="2030" value={form.year} onChange={e => fc('year', e.target.value)} className={inp('year')} />
              </ModalField>
              <ModalField label="Color" error={errors.color}>
                <input value={form.color} onChange={e => fc('color', e.target.value)} className={inp('color')} placeholder="e.g. Pearl White" />
              </ModalField>
              <ModalField label="Plate Number" error={errors.plateNumber}>
                <input value={form.plateNumber} onChange={e => fc('plateNumber', e.target.value)} className={inp('plateNumber')} placeholder="e.g. SCT-1099" />
              </ModalField>
              <ModalField label="Odometer (km)">
                <input type="number" min="0" value={form.odometer} onChange={e => fc('odometer', e.target.value)} className={inp('odometer')} placeholder="0" />
              </ModalField>
            </div>
          </div>

          {/* Specs */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Specifications</p>
            <div className="grid grid-cols-2 gap-4">
              {isFuel && (
                <ModalField label="Engine Size" error={errors.engineSize}>
                  <input value={form.engineSize} onChange={e => fc('engineSize', e.target.value)} className={inp('engineSize')} placeholder="e.g. 125cc" />
                </ModalField>
              )}
              {isElectric && (
                <>
                  <ModalField label="Battery Range (km)" error={errors.batteryRange}>
                    <input type="number" min="0" value={form.batteryRange} onChange={e => fc('batteryRange', e.target.value)} className={inp('batteryRange')} placeholder="e.g. 100" />
                  </ModalField>
                  <ModalField label="Battery Health (%)">
                    <input type="number" min="0" max="100" value={form.batteryHealth} onChange={e => fc('batteryHealth', e.target.value)} className={inp('batteryHealth')} placeholder="100" />
                  </ModalField>
                </>
              )}
              <ModalField label="Max Speed (km/h)">
                <input type="number" min="0" value={form.maxSpeed} onChange={e => fc('maxSpeed', e.target.value)} className={inp('maxSpeed')} placeholder={form.category === 'bicycle' ? '0' : 'e.g. 95'} />
              </ModalField>
            </div>
          </div>

          {/* Pricing */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Pricing</p>
            <div className="grid grid-cols-2 gap-4">
              <ModalField label="Day Rate ($)" error={errors.dailyRate}>
                <input type="number" min="0" step="0.01" value={form.dailyRate} onChange={e => fc('dailyRate', e.target.value)} className={inp('dailyRate')} placeholder="35" />
              </ModalField>
              <ModalField label="Hour Rate ($)" error={errors.hourlyRate}>
                <input type="number" min="0" step="0.01" value={form.hourlyRate} onChange={e => fc('hourlyRate', e.target.value)} className={inp('hourlyRate')} placeholder="8" />
              </ModalField>
              <ModalField label="Deposit ($)" error={errors.depositAmount}>
                <input type="number" min="0" value={form.depositAmount} onChange={e => fc('depositAmount', e.target.value)} className={inp('depositAmount')} placeholder="200" />
              </ModalField>
            </div>
          </div>

          {/* Image & Description */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Media & Description</p>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Vehicle Photo</label>
                <div className="flex gap-3">
                  <div className="relative shrink-0 w-28 h-24 rounded-xl overflow-hidden border bg-gray-50">
                    <img src={effectiveImage} alt="preview" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).src = CATEGORY_DEFAULTS[form.category]; }} />
                    {(uploadPreview || form.image) && (
                      <button type="button" onClick={clearImage} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black/80"><Trash2 size={10} /></button>
                    )}
                    {!uploadPreview && !form.image && (
                      <div className="absolute inset-0 flex items-center justify-center"><span className="text-xs text-gray-400 text-center px-1">Default</span></div>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5 w-fit">
                      <button type="button" onClick={() => setImageTab('upload')} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${imageTab === 'upload' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}><Upload size={11} /> Upload</button>
                      <button type="button" onClick={() => setImageTab('url')} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${imageTab === 'url' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}><Link size={11} /> URL</button>
                    </div>
                    {imageTab === 'upload' ? (
                      <div>
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg text-xs text-gray-500 hover:border-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors w-full">
                          <Upload size={13} />{uploadPreview ? 'Replace image…' : 'Choose image from device…'}
                        </button>
                        <p className="text-xs text-gray-400 mt-1">JPG, PNG, WebP — max 5 MB</p>
                      </div>
                    ) : (
                      <div>
                        <input value={form.image} onChange={e => { pf({ image: e.target.value }); setUploadPreview(''); }} placeholder="https://images.unsplash.com/…" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400" />
                        <p className="text-xs text-gray-400 mt-1">Paste any public image URL</p>
                      </div>
                    )}
                    {!uploadPreview && !form.image && (
                      <p className="text-xs text-gray-400 flex items-center gap-1"><ImageIcon size={11} /> Using default {form.category} photo</p>
                    )}
                  </div>
                </div>
              </div>

              <ModalField label="Description" error={errors.description}>
                <textarea
                  value={form.description}
                  onChange={e => fc('description', e.target.value)}
                  rows={3}
                  placeholder="Short description of the vehicle for customers…"
                  className={`w-full border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-gray-400 ${errors.description ? 'border-red-300' : 'border-gray-200'}`}
                />
              </ModalField>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50 rounded-b-2xl shrink-0">
          <div className="text-xs text-gray-400">
            Will be assigned ID: <span className="font-mono text-gray-600">V{String(existingCount + 1).padStart(3, '0')}</span>
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 border rounded-xl text-sm text-gray-600 hover:bg-white transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 disabled:opacity-60 transition-colors"
            >
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : <><Plus size={14} /> Add Vehicle</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddAddonModal({ onClose, onSave, existingCount }: {
  onClose: () => void;
  onSave: (addon: Addon) => Promise<void>;
  existingCount: number;
}) {
  const [form, setForm] = useState<AddonForm>(emptyAddonForm());
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof AddonForm, string>>>({});

  const pf = (p: Partial<AddonForm>) => setForm(prev => ({ ...prev, ...p }));
  const inp = (id: keyof AddonForm) => `w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400 ${errors[id] ? 'border-red-300' : 'border-gray-200'}`;
  const sel = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400";

  function validate(): boolean {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = 'Required';
    if (!form.description.trim()) e.description = 'Required';
    if (!form.icon.trim()) e.icon = 'Required';
    if (!form.pricePerDay || isNaN(+form.pricePerDay) || +form.pricePerDay <= 0) e.pricePerDay = 'Must be > 0';
    if (!form.pricePerHour || isNaN(+form.pricePerHour) || +form.pricePerHour <= 0) e.pricePerHour = 'Must be > 0';
    if (!form.totalStock || isNaN(+form.totalStock) || +form.totalStock <= 0) e.totalStock = 'Must be > 0';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);

    const addon: Addon = {
      id: `A${String(existingCount + 1).padStart(3, '0')}`,
      name: form.name.trim(),
      description: form.description.trim(),
      icon: form.icon.trim(),
      pricePerDay: +form.pricePerDay,
      pricePerHour: +form.pricePerHour,
      totalStock: +form.totalStock,
      rented: 0,
    };

    try {
      await onSave(addon);
      onClose();
    } catch (err) {
      toast.error(`Failed to add add-on: ${String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const fc = (k: keyof AddonForm, v: string) => { pf({ [k]: v }); setErrors(p => ({ ...p, [k]: undefined })); };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <div>
            <h3 className="text-gray-900">Add New Add-on</h3>
            <p className="text-xs text-gray-500 mt-0.5">Create a new rental accessory for customers</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
        </div>

        <div className="overflow-y-auto p-6 flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <ModalField label="Add-on Name" error={errors.name}>
                <input value={form.name} onChange={e => fc('name', e.target.value)} className={inp('name')} placeholder="e.g. Rain Cape" />
              </ModalField>
            </div>
            <ModalField label="Icon" error={errors.icon}>
              <select value={form.icon} onChange={e => fc('icon', e.target.value)} className={sel}>
                {ADDON_ICON_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </ModalField>
            <ModalField label="Total Stock" error={errors.totalStock}>
              <input type="number" min="1" step="1" value={form.totalStock} onChange={e => fc('totalStock', e.target.value)} className={inp('totalStock')} placeholder="10" />
            </ModalField>
            <div className="col-span-2">
              <ModalField label="Description" error={errors.description}>
                <textarea
                  value={form.description}
                  onChange={e => fc('description', e.target.value)}
                  rows={3}
                  placeholder="Short description for customers"
                  className={`w-full border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-gray-400 ${errors.description ? 'border-red-300' : 'border-gray-200'}`}
                />
              </ModalField>
            </div>
          </div>

          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Pricing</p>
            <div className="grid grid-cols-2 gap-4">
              <ModalField label="Day Rate ($)" error={errors.pricePerDay}>
                <input type="number" min="0" step="0.01" value={form.pricePerDay} onChange={e => fc('pricePerDay', e.target.value)} className={inp('pricePerDay')} placeholder="5" />
              </ModalField>
              <ModalField label="Hour Rate ($)" error={errors.pricePerHour}>
                <input type="number" min="0" step="0.01" value={form.pricePerHour} onChange={e => fc('pricePerHour', e.target.value)} className={inp('pricePerHour')} placeholder="1.5" />
              </ModalField>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50 rounded-b-2xl shrink-0">
          <div className="text-xs text-gray-400">
            Will be assigned ID: <span className="font-mono text-gray-600">A{String(existingCount + 1).padStart(3, '0')}</span>
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 border rounded-xl text-sm text-gray-600 hover:bg-white transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 disabled:opacity-60 transition-colors"
            >
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving...</> : <><Plus size={14} /> Add Add-on</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditVehicleModal({ vehicle, onClose, onSave }: {
  vehicle: Vehicle;
  onClose: () => void;
  onSave: (id: string, changes: Partial<Vehicle>) => Promise<void>;
}) {
  const initForm = (v: Vehicle): VehicleForm => ({
    name: v.name,
    category: v.category,
    type: v.type,
    year: String(v.year),
    color: v.color,
    plateNumber: v.plateNumber,
    engineSize: v.engineSize ?? '',
    batteryRange: v.batteryRange ? String(v.batteryRange) : '',
    maxSpeed: v.maxSpeed ? String(v.maxSpeed) : '',
    dailyRate: String(v.dailyRate),
    hourlyRate: String(v.hourlyRate),
    depositAmount: String(v.depositAmount),
    image: v.image.startsWith('data:') ? '' : v.image,
    description: v.description,
    odometer: String(v.odometer),
    batteryHealth: v.batteryHealth ? String(v.batteryHealth) : '',
  });

  const [form, setForm] = useState<VehicleForm>(() => initForm(vehicle));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof VehicleForm, string>>>({});
  const [imageTab, setImageTab] = useState<'upload' | 'url'>('upload');
  const [uploadPreview, setUploadPreview] = useState<string>(
    vehicle.image.startsWith('data:') ? vehicle.image : ''
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pf = (p: Partial<VehicleForm>) => setForm(prev => ({ ...prev, ...p }));

  const isElectric = form.type === 'electric';
  const isFuel = form.type === 'fuel';

  const effectiveImage = uploadPreview || form.image.trim() || CATEGORY_DEFAULTS[form.category];

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5 MB'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
      setUploadPreview(ev.target?.result as string);
      pf({ image: '' });
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    setUploadPreview('');
    pf({ image: '' });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function validate(): boolean {
    const e: typeof errors = {};
    if (!form.name.trim()) e.name = 'Required';
    if (!form.color.trim()) e.color = 'Required';
    if (!form.plateNumber.trim()) e.plateNumber = 'Required';
    if (!form.description.trim()) e.description = 'Required';
    if (!form.dailyRate || isNaN(+form.dailyRate) || +form.dailyRate <= 0) e.dailyRate = 'Must be > 0';
    if (!form.hourlyRate || isNaN(+form.hourlyRate) || +form.hourlyRate <= 0) e.hourlyRate = 'Must be > 0';
    if (!form.depositAmount || isNaN(+form.depositAmount) || +form.depositAmount <= 0) e.depositAmount = 'Must be > 0';
    if (isFuel && !form.engineSize.trim()) e.engineSize = 'Required for fuel vehicles';
    if (isElectric && (!form.batteryRange || isNaN(+form.batteryRange))) e.batteryRange = 'Required for electric vehicles';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSave() {
    if (!validate()) return;
    setSaving(true);
    const changes: Partial<Vehicle> = {
      name: form.name.trim(),
      category: form.category,
      type: form.type,
      dailyRate: +form.dailyRate,
      hourlyRate: +form.hourlyRate,
      depositAmount: +form.depositAmount,
      image: uploadPreview || form.image.trim() || CATEGORY_DEFAULTS[form.category],
      plateNumber: form.plateNumber.trim().toUpperCase(),
      year: +form.year,
      color: form.color.trim(),
      engineSize: isFuel ? form.engineSize.trim() : undefined,
      batteryRange: isElectric && form.batteryRange ? +form.batteryRange : undefined,
      maxSpeed: form.maxSpeed ? +form.maxSpeed : 0,
      odometer: +form.odometer || 0,
      batteryHealth: isElectric && form.batteryHealth ? +form.batteryHealth : undefined,
      description: form.description.trim(),
    };
    try {
      await onSave(vehicle.id, changes);
      onClose();
    } catch (err) {
      toast.error(`Failed to save vehicle: ${String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const fc = (k: keyof VehicleForm, v: string) => { pf({ [k]: v }); setErrors(p => ({ ...p, [k]: undefined })); };
  const inp = (id: keyof VehicleForm) => `w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400 ${errors[id] ? 'border-red-300' : 'border-gray-200'}`;
  const sel = "w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400";

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
          <div>
            <h3 className="text-gray-900">Edit Vehicle</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              <span className="font-mono text-gray-600">{vehicle.id}</span> · changes apply immediately
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
        </div>

        <div className="overflow-y-auto p-6 flex flex-col gap-5">
          {/* Basic info */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Basic Information</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <ModalField label="Vehicle Name" error={errors.name}>
                  <input value={form.name} onChange={e => fc('name', e.target.value)} className={inp('name')} placeholder="e.g. Honda PCX 125" />
                </ModalField>
              </div>
              <ModalField label="Category">
                <select value={form.category} onChange={e => pf({ category: e.target.value as any })} className={sel}>
                  <option value="scooter">🛵 Scooter</option>
                  <option value="ebike">⚡ E-Bike</option>
                  <option value="bicycle">🚲 Bicycle</option>
                </select>
              </ModalField>
              <ModalField label="Power Type">
                <select value={form.type} onChange={e => pf({ type: e.target.value as any })} className={sel}>
                  <option value="fuel">⛽ Gas / Fuel</option>
                  <option value="electric">🔋 Electric</option>
                  <option value="manual">🦵 Manual</option>
                </select>
              </ModalField>
              <ModalField label="Year">
                <input type="number" min="2010" max="2030" value={form.year} onChange={e => fc('year', e.target.value)} className={inp('year')} />
              </ModalField>
              <ModalField label="Color" error={errors.color}>
                <input value={form.color} onChange={e => fc('color', e.target.value)} className={inp('color')} placeholder="e.g. Pearl White" />
              </ModalField>
              <ModalField label="Plate Number" error={errors.plateNumber}>
                <input value={form.plateNumber} onChange={e => fc('plateNumber', e.target.value)} className={inp('plateNumber')} placeholder="e.g. SCT-1099" />
              </ModalField>
              <ModalField label="Odometer (km)">
                <input type="number" min="0" value={form.odometer} onChange={e => fc('odometer', e.target.value)} className={inp('odometer')} placeholder="0" />
              </ModalField>
            </div>
          </div>

          {/* Specs */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Specifications</p>
            <div className="grid grid-cols-2 gap-4">
              {isFuel && (
                <ModalField label="Engine Size" error={errors.engineSize}>
                  <input value={form.engineSize} onChange={e => fc('engineSize', e.target.value)} className={inp('engineSize')} placeholder="e.g. 125cc" />
                </ModalField>
              )}
              {isElectric && (
                <>
                  <ModalField label="Battery Range (km)" error={errors.batteryRange}>
                    <input type="number" min="0" value={form.batteryRange} onChange={e => fc('batteryRange', e.target.value)} className={inp('batteryRange')} placeholder="e.g. 100" />
                  </ModalField>
                  <ModalField label="Battery Health (%)">
                    <input type="number" min="0" max="100" value={form.batteryHealth} onChange={e => fc('batteryHealth', e.target.value)} className={inp('batteryHealth')} placeholder="100" />
                  </ModalField>
                </>
              )}
              <ModalField label="Max Speed (km/h)">
                <input type="number" min="0" value={form.maxSpeed} onChange={e => fc('maxSpeed', e.target.value)} className={inp('maxSpeed')} placeholder={form.category === 'bicycle' ? '0' : 'e.g. 95'} />
              </ModalField>
            </div>
          </div>

          {/* Pricing */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Pricing</p>
            <div className="grid grid-cols-2 gap-4">
              <ModalField label="Day Rate ($)" error={errors.dailyRate}>
                <input type="number" min="0" step="0.01" value={form.dailyRate} onChange={e => fc('dailyRate', e.target.value)} className={inp('dailyRate')} placeholder="35" />
              </ModalField>
              <ModalField label="Hour Rate ($)" error={errors.hourlyRate}>
                <input type="number" min="0" step="0.01" value={form.hourlyRate} onChange={e => fc('hourlyRate', e.target.value)} className={inp('hourlyRate')} placeholder="8" />
              </ModalField>
              <ModalField label="Deposit ($)" error={errors.depositAmount}>
                <input type="number" min="0" value={form.depositAmount} onChange={e => fc('depositAmount', e.target.value)} className={inp('depositAmount')} placeholder="200" />
              </ModalField>
            </div>
          </div>

          {/* Image & Description */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-3">Media & Description</p>
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs text-gray-500 mb-1.5 block">Vehicle Photo</label>
                <div className="flex gap-3">
                  <div className="relative shrink-0 w-28 h-24 rounded-xl overflow-hidden border bg-gray-50">
                    <img src={effectiveImage} alt="preview" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).src = CATEGORY_DEFAULTS[form.category]; }} />
                    {(uploadPreview || form.image) && (
                      <button type="button" onClick={clearImage} className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black/80"><Trash2 size={10} /></button>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5 w-fit">
                      <button type="button" onClick={() => setImageTab('upload')} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${imageTab === 'upload' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}><Upload size={11} /> Upload</button>
                      <button type="button" onClick={() => setImageTab('url')} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors ${imageTab === 'url' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}><Link size={11} /> URL</button>
                    </div>
                    {imageTab === 'upload' ? (
                      <div>
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg text-xs text-gray-500 hover:border-gray-400 hover:text-gray-700 hover:bg-gray-50 transition-colors w-full">
                          <Upload size={13} />{uploadPreview ? 'Replace image…' : 'Choose image from device…'}
                        </button>
                        <p className="text-xs text-gray-400 mt-1">JPG, PNG, WebP — max 5 MB</p>
                      </div>
                    ) : (
                      <div>
                        <input value={form.image} onChange={e => { pf({ image: e.target.value }); setUploadPreview(''); }} placeholder="https://images.unsplash.com/…" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-gray-400" />
                        <p className="text-xs text-gray-400 mt-1">Paste any public image URL</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <ModalField label="Description" error={errors.description}>
                <textarea
                  value={form.description}
                  onChange={e => fc('description', e.target.value)}
                  rows={3}
                  placeholder="Short description of the vehicle for customers…"
                  className={`w-full border rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:border-gray-400 ${errors.description ? 'border-red-300' : 'border-gray-200'}`}
                />
              </ModalField>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t bg-gray-50 rounded-b-2xl shrink-0">
          <p className="text-xs text-gray-400">ID: <span className="font-mono text-gray-600">{vehicle.id}</span></p>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-4 py-2 border rounded-xl text-sm text-gray-600 hover:bg-white transition-colors">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 disabled:opacity-60 transition-colors"
            >
              {saving ? <><Loader2 size={14} className="animate-spin" /> Saving…</> : <><Pencil size={14} /> Save Changes</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

type AdminNav = 'dashboard' | 'fleet' | 'bookings' | 'schedule' | 'fulfillment' | 'returns' | 'revenue';

const STATUS_CONFIG = {
  available: { label: 'Available', bg: 'bg-emerald-100', text: 'text-emerald-700', dot: 'bg-emerald-500' },
  rented: { label: 'Rented', bg: 'bg-blue-100', text: 'text-blue-700', dot: 'bg-blue-500' },
  overdue: { label: 'Overdue', bg: 'bg-red-100', text: 'text-red-700', dot: 'bg-red-500' },
  maintenance: { label: 'Maintenance', bg: 'bg-amber-100', text: 'text-amber-700', dot: 'bg-amber-500' },
  buffer: { label: 'Buffer (30m)', bg: 'bg-gray-100', text: 'text-gray-600', dot: 'bg-gray-400' },
};

const BOOKING_STATUS_CONFIG = {
  upcoming: { label: 'Upcoming', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  active: { label: 'Active', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  overdue: { label: 'Overdue', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
  completed: { label: 'Completed', bg: 'bg-gray-50', text: 'text-gray-600', border: 'border-gray-200' },
  cancelled: { label: 'Cancelled', bg: 'bg-gray-50', text: 'text-gray-400', border: 'border-gray-200' },
};

function VehicleStatusBadge({ status }: { status: Vehicle['status'] }) {
  const c = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs ${c.bg} ${c.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {c.label}
    </span>
  );
}

function BookingStatusBadge({ status }: { status: Booking['status'] }) {
  const c = BOOKING_STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs border ${c.bg} ${c.text} ${c.border}`}>
      {c.label}
    </span>
  );
}

function StatCard({ label, value, sub, icon, color }: { label: string; value: string | number; sub?: string; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-white rounded-2xl border p-5 flex items-start gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-2xl text-gray-900">{value}</p>
        <p className="text-xs text-gray-500">{label}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export function AdminPortal({ vehicles, bookings, addons, onAddVehicle, onAddAddon, onUpdateVehicle, onDeleteVehicle, onUpdateBooking, onUpdateAddon, onRefresh, apiUrl, apiHeaders }: Props) {
  const [nav, setNav] = useState<AdminNav>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<Booking['status'] | 'all'>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAddAddonModal, setShowAddAddonModal] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [confirmDeleteVehicle, setConfirmDeleteVehicle] = useState<Vehicle | null>(null);
  const [fleetSearch, setFleetSearch] = useState('');
  const [fleetStatusFilter, setFleetStatusFilter] = useState<Vehicle['status'] | 'all'>('all');
  const [fleetCategoryFilter, setFleetCategoryFilter] = useState<VehicleCategory | 'all'>('all');
  const [fleetSort, setFleetSort] = useState<'name' | 'rate' | 'odometer'>('name');
  const [resetting, setResetting] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [contactBooking, setContactBooking] = useState<Booking | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  // Per-booking addon overrides in fulfillment (bookingId -> addonId -> qty)
  const [fulfillmentAddons, setFulfillmentAddons] = useState<Record<string, Record<string, number>>>({});

  const copyToClipboard = useCallback((text: string, field: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  }, []);
  const [returnForm, setReturnForm] = useState<{ notes: string; damage: boolean; amount: number; odometer: string; battery: string }>({
    notes: '', damage: false, amount: 0, odometer: '', battery: '',
  });

  // Stats
  const stats = useMemo(() => {
    const completedBookings = bookings.filter(b => b.status === 'completed');
    const totalRevenue = completedBookings.reduce((s, b) => s + b.rentalFee + (b.lateFee ?? 0) + (b.damageAmount ?? 0), 0);
    const avgRevenue = completedBookings.length > 0 ? totalRevenue / completedBookings.length : 0;
    const avgDays = completedBookings.length > 0
      ? completedBookings.reduce((s, b) => s + Math.max(1, Math.ceil((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 86400000)), 0) / completedBookings.length
      : 0;

    // "Today" windows in UTC: midnight→midnight
    const todayStart = new Date(); todayStart.setUTCHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setUTCHours(23, 59, 59, 999);
    const todayTs = [todayStart.getTime(), todayEnd.getTime()] as const;
    const inToday = (iso: string) => { const t = new Date(iso).getTime(); return t >= todayTs[0] && t <= todayTs[1]; };

    const todayPickups = bookings.filter(b =>
      (b.status === 'upcoming' || b.status === 'active') && inToday(b.startTime)
    ).length;
    const todayReturns = bookings.filter(b =>
      (b.status === 'active' || b.status === 'overdue') && inToday(b.endTime)
    ).length;

    const activeVehicles = vehicles.filter(v => v.status === 'rented' || v.status === 'overdue').length;
    const occupancy = vehicles.length > 0 ? Math.round((activeVehicles / vehicles.length) * 100) : 0;

    return {
      total: vehicles.length,
      available: vehicles.filter(v => v.status === 'available').length,
      rented: vehicles.filter(v => v.status === 'rented').length,
      overdue: bookings.filter(b => b.status === 'overdue').length,
      maintenance: vehicles.filter(v => v.status === 'maintenance').length,
      buffer: vehicles.filter(v => v.status === 'buffer').length,
      revenue: totalRevenue,
      avgRevenue,
      avgDays,
      completedCount: completedBookings.length,
      pendingKyc: bookings.filter(b => b.status === 'upcoming' && !b.kycVerified).length,
      todayPickups,
      todayReturns,
      occupancy,
    };
  }, [vehicles, bookings]);

  // Weekly revenue chart: distribute completed booking revenue across days of the week
  const revenueData = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const base = [42, 65, 58, 87, 112, 159, 98]; // baseline traffic pattern
    const byDay = [0, 0, 0, 0, 0, 0, 0];
    bookings.filter(b => b.status === 'completed').forEach(b => {
      const dayIdx = new Date(b.endTime).getDay();
      byDay[dayIdx] += b.rentalFee + (b.lateFee ?? 0);
    });
    return days.map((day, i) => ({ day, revenue: base[i] + byDay[i] }));
  }, [bookings]);

  const fleetPieData = [
    { name: 'Available', value: stats.available, color: '#10b981' },
    { name: 'Rented', value: stats.rented, color: '#3b82f6' },
    { name: 'Overdue', value: stats.overdue, color: '#ef4444' },
    { name: 'Maintenance', value: stats.maintenance, color: '#f59e0b' },
    { name: 'Buffer', value: stats.buffer, color: '#9ca3af' },
  ].filter(d => d.value > 0);

  // Recent activity feed derived from booking lifecycle timestamps
  const activityFeed = useMemo(() => {
    type ActivityEvent = { ts: number; icon: string; color: string; text: string; sub: string; bookingId: string };
    const events: ActivityEvent[] = [];
    bookings.forEach(b => {
      const v = vehicles.find(x => x.id === b.vehicleId);
      const vName = v?.name ?? b.vehicleId;
      if (b.returnedAt) events.push({ ts: new Date(b.returnedAt).getTime(), icon: '↩', color: 'bg-gray-100 text-gray-600', text: `${vName} returned`, sub: `${b.customerName} · ${b.depositStatus === 'voided' ? 'Deposit released' : 'Deposit captured'}`, bookingId: b.id });
      if (b.checkedOutAt) events.push({ ts: new Date(b.checkedOutAt).getTime(), icon: '🛵', color: 'bg-blue-50 text-blue-600', text: `${vName} checked out`, sub: `to ${b.customerName}`, bookingId: b.id });
      if (b.status === 'overdue') events.push({ ts: new Date(b.endTime).getTime(), icon: '⚠', color: 'bg-red-50 text-red-600', text: `${vName} overdue`, sub: `${b.customerName} · ${b.customerPhone}`, bookingId: b.id });
      if (b.status === 'upcoming' || b.status === 'active') events.push({ ts: new Date(b.startTime).getTime() - 86400000, icon: '📋', color: 'bg-emerald-50 text-emerald-600', text: `New booking: ${vName}`, sub: `${b.customerName} · ${new Date(b.startTime).toLocaleDateString()}`, bookingId: b.id });
    });
    return events.sort((a, b) => b.ts - a.ts).slice(0, 9);
  }, [bookings, vehicles]);

  const filteredFleet = useMemo(() => {
    const q = fleetSearch.toLowerCase();
    return vehicles
      .filter(v => {
        if (fleetStatusFilter !== 'all' && v.status !== fleetStatusFilter) return false;
        if (fleetCategoryFilter !== 'all' && v.category !== fleetCategoryFilter) return false;
        if (q && !v.name.toLowerCase().includes(q) && !v.plateNumber.toLowerCase().includes(q) && !v.color.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (fleetSort === 'rate') return a.dailyRate - b.dailyRate;
        if (fleetSort === 'odometer') return b.odometer - a.odometer;
        return a.name.localeCompare(b.name);
      });
  }, [vehicles, fleetSearch, fleetStatusFilter, fleetCategoryFilter, fleetSort]);

  const timeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m}m ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ago`;
    return `${Math.floor(h / 24)}d ago`;
  };

  const activeBookings = useMemo(() => bookings.filter(b => b.status === 'active' || b.status === 'overdue'), [bookings]);
  const upcomingBookings = useMemo(() => bookings.filter(b => b.status === 'upcoming'), [bookings]);
  const filteredBookings = useMemo(() => {
    let list = bookings;
    if (bookingStatusFilter !== 'all') list = list.filter(b => b.status === bookingStatusFilter);
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(b =>
        b.customerName.toLowerCase().includes(q) ||
        b.customerEmail.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.vehicleId.toLowerCase().includes(q)
      );
    }
    return list;
  }, [bookings, searchQuery, bookingStatusFilter]);

  function toggleMaintenance(v: Vehicle) {
    const newStatus = v.status === 'maintenance' ? 'available' : 'maintenance';
    onUpdateVehicle(v.id, { status: newStatus });
    toast.success(`${v.name} set to ${newStatus}.`);
    if (selectedVehicle?.id === v.id) setSelectedVehicle({ ...v, status: newStatus });
  }

  function releaseBuffer(v: Vehicle) {
    onUpdateVehicle(v.id, { status: 'available', bufferEndsAt: null });
    toast.success(`${v.name} is now available for booking.`);
    if (selectedVehicle?.id === v.id) setSelectedVehicle({ ...v, status: 'available', bufferEndsAt: null });
  }

  function bufferMinutesLeft(v: Vehicle): number | null {
    if (!v.bufferEndsAt) return null;
    const diff = new Date(v.bufferEndsAt).getTime() - Date.now();
    return diff > 0 ? Math.ceil(diff / 60000) : 0;
  }

  function processReturn(booking: Booking, depositAction: 'capture' | 'void') {
    const vehicle = vehicles.find(v => v.id === booking.vehicleId);
    const now = new Date();
    const bufferEnd = new Date(now.getTime() + 30 * 60000).toISOString();
    const damageAmount = returnForm.damage ? returnForm.amount : 0;

    const endTime = new Date(booking.endTime).getTime();
    const currentTime = now.getTime();
    const lateMilliseconds = currentTime - endTime;
    const lateHours = lateMilliseconds / (1000 * 60 * 60);

    let lateFee = 0;
    if (lateHours > 2) {
      lateFee = 10;
    } else if (lateHours > 1) {
      lateFee = 5;
    }

    onUpdateBooking(booking.id, {
      status: 'completed',
      returnNotes: returnForm.notes,
      damageReported: returnForm.damage,
      damageAmount,
      lateFee,
      postRidePhotos: 3,
      depositStatus: depositAction === 'capture' ? 'captured' : 'voided',
      returnedAt: now.toISOString(),
      bufferEndsAt: bufferEnd,
    });

    if (vehicle) {
      const vehicleUpdates: Partial<Vehicle> = { status: 'buffer', bufferEndsAt: bufferEnd };
      const newOdometer = returnForm.odometer ? parseInt(returnForm.odometer, 10) : null;
      const newBattery = returnForm.battery ? parseInt(returnForm.battery, 10) : null;
      if (newOdometer !== null && newOdometer > vehicle.odometer) vehicleUpdates.odometer = newOdometer;
      if (newBattery !== null && vehicle.batteryHealth !== undefined) vehicleUpdates.batteryHealth = Math.min(100, Math.max(0, newBattery));
      onUpdateVehicle(vehicle.id, vehicleUpdates);
    }

    const depositMsg = depositAction === 'capture'
      ? `Deposit captured: $${damageAmount || booking.depositAmount}.`
      : 'Deposit released to customer.';
    const lateFeeMsg = lateFee > 0 ? ` Late fee of $${lateFee} applied.` : '';
    toast.success(`Return processed. ${depositMsg}${lateFeeMsg} Vehicle enters 30-min buffer.`);
    setSelectedBooking(null);
    setReturnForm({ notes: '', damage: false, amount: 0, odometer: '', battery: '' });
  }

  const handleResetData = useCallback(async () => {
    if (!apiUrl) {
      toast.error('Reset requires the API to be configured.');
      return;
    }
    setResetting(true);
    try {
      const res = await fetch(`${apiUrl}/reset`, { method: 'POST', headers: apiHeaders, credentials: 'include' });
      if (!res.ok) throw new Error(`${res.status}`);
      await onRefresh();
      toast.success('Demo data reset to defaults.');
    } catch (err) {
      toast.error('Reset failed. Check API connection.');
    } finally {
      setResetting(false);
    }
  }, [apiUrl, apiHeaders, onRefresh]);

  const navItems: { key: AdminNav; label: string; icon: React.ReactNode }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
    { key: 'fleet', label: 'Fleet', icon: <Truck size={18} /> },
    { key: 'bookings', label: 'Bookings', icon: <CalendarDays size={18} /> },
    { key: 'schedule', label: 'Schedule', icon: <CalendarCheck size={18} /> },
    { key: 'fulfillment', label: 'Fulfillment', icon: <Users size={18} /> },
    { key: 'returns', label: 'Returns', icon: <ArrowLeftRight size={18} /> },
    { key: 'revenue', label: 'Revenue', icon: <BarChart3 size={18} /> },
  ];

  return (
    <div className="flex h-[calc(100vh-3.5rem)] bg-gray-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-56' : 'w-14'} bg-[#030213] flex flex-col shrink-0 transition-all duration-200`}>
        <div className="flex items-center justify-between p-3 border-b border-white/10">
          {sidebarOpen && <span className="text-white text-sm px-1">Admin</span>}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white ml-auto">
            {sidebarOpen ? <X size={16} /> : <ChevronRight size={16} />}
          </button>
        </div>
        <nav className="flex-1 p-2 flex flex-col gap-0.5">
          {navItems.map(item => (
            <button
              key={item.key}
              onClick={() => setNav(item.key)}
              className={`flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-sm transition-colors w-full text-left ${
                nav === item.key ? 'bg-white/15 text-white' : 'text-white/60 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="shrink-0">{item.icon}</span>
              {sidebarOpen && <span>{item.label}</span>}
              {sidebarOpen && item.key === 'returns' && stats.overdue > 0 && (
                <span className="ml-auto bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{stats.overdue}</span>
              )}
              {sidebarOpen && item.key === 'fulfillment' && stats.pendingKyc > 0 && (
                <span className="ml-auto bg-amber-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">{stats.pendingKyc}</span>
              )}
            </button>
          ))}
        </nav>
        <div className={`p-3 border-t border-white/10 flex flex-col gap-2`}>
          <button
            onClick={onRefresh}
            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs text-white/50 hover:bg-white/10 hover:text-white transition-colors w-full`}
          >
            <RefreshCw size={13} className="shrink-0" />
            {sidebarOpen && 'Refresh Data'}
          </button>
          {apiUrl && (
            <button
              onClick={handleResetData}
              disabled={resetting}
              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs text-white/30 hover:bg-red-900/30 hover:text-red-400 transition-colors w-full disabled:opacity-40`}
              title="Reset demo data to defaults"
            >
              {resetting ? <Loader2 size={13} className="shrink-0 animate-spin" /> : <RotateCcw size={13} className="shrink-0" />}
              {sidebarOpen && (resetting ? 'Resetting…' : 'Reset Demo Data')}
            </button>
          )}
          {sidebarOpen && <p className="text-xs text-white/20 px-1">RentalCo Admin v2.0</p>}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        {/* Dashboard */}
        {nav === 'dashboard' && (
          <div className="p-6 max-w-6xl">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-gray-900">Fleet Overview</h2>
                <p className="text-xs text-gray-500">Live status · Last updated just now</p>
              </div>
              {stats.overdue > 0 && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-xl text-sm">
                  <AlertTriangle size={16} /> {stats.overdue} overdue rental{stats.overdue > 1 ? 's' : ''} require attention
                </div>
              )}
            </div>

            {/* Today's quick-stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="bg-blue-600 text-white rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                  <CalendarCheck size={18} className="text-white" />
                </div>
                <div>
                  <p className="text-2xl leading-none">{stats.todayPickups}</p>
                  <p className="text-xs text-blue-100 mt-0.5">Pickups Today</p>
                </div>
              </div>
              <div className="bg-violet-600 text-white rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                  <CalendarX size={18} className="text-white" />
                </div>
                <div>
                  <p className="text-2xl leading-none">{stats.todayReturns}</p>
                  <p className="text-xs text-violet-100 mt-0.5">Returns Today</p>
                </div>
              </div>
              <div className={`${stats.overdue > 0 ? 'bg-red-600' : 'bg-gray-700'} text-white rounded-2xl p-4 flex items-center gap-3`}>
                <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                  <AlertTriangle size={18} className="text-white" />
                </div>
                <div>
                  <p className="text-2xl leading-none">{stats.overdue}</p>
                  <p className={`text-xs mt-0.5 ${stats.overdue > 0 ? 'text-red-100' : 'text-gray-300'}`}>Overdue</p>
                </div>
              </div>
              <div className="bg-emerald-600 text-white rounded-2xl p-4 flex items-center gap-3">
                <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
                  <Activity size={18} className="text-white" />
                </div>
                <div>
                  <p className="text-2xl leading-none">{stats.occupancy}%</p>
                  <p className="text-xs text-emerald-100 mt-0.5">Occupancy</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
              <StatCard label="Total Fleet" value={stats.total} icon={<Truck size={20} className="text-gray-600" />} color="bg-gray-100" />
              <StatCard label="Available" value={stats.available} icon={<CheckCircle2 size={20} className="text-emerald-600" />} color="bg-emerald-100" />
              <StatCard label="Currently Rented" value={stats.rented} icon={<Clock size={20} className="text-blue-600" />} color="bg-blue-100" />
              <StatCard label="Overdue" value={stats.overdue} sub="Needs attention" icon={<AlertTriangle size={20} className="text-red-600" />} color="bg-red-100" />
              <StatCard label="In Maintenance" value={stats.maintenance} icon={<Wrench size={20} className="text-amber-600" />} color="bg-amber-100" />
              <StatCard label="In Buffer" value={stats.buffer} sub="Cleaning / inspection" icon={<RefreshCw size={20} className="text-gray-500" />} color="bg-gray-100" />
              <StatCard label="Total Revenue" value={`$${stats.revenue.toFixed(0)}`} sub={`${stats.completedCount} completed`} icon={<DollarSign size={20} className="text-emerald-600" />} color="bg-emerald-100" />
              <StatCard label="KYC Pending" value={stats.pendingKyc} icon={<Shield size={20} className="text-blue-600" />} color="bg-blue-100" />
            </div>

            {/* Charts row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              <div className="lg:col-span-2 bg-white rounded-2xl border p-5">
                <h3 className="text-gray-700 mb-4">Weekly Revenue</h3>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={revenueData} barSize={28}>
                    <XAxis key="xaxis-d" dataKey="day" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                    <YAxis key="yaxis-d" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
                    <Tooltip key="tooltip-d" formatter={(v: number) => [`$${v}`, 'Revenue']} cursor={{ fill: '#f9fafb' }} />
                    <Bar key="bar-d" name="Revenue" dataKey="revenue" fill="#030213" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="bg-white rounded-2xl border p-5">
                <h3 className="text-gray-700 mb-4">Fleet Status</h3>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie key="pie-fleet" data={fleetPieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value" nameKey="name" isAnimationActive={false}>
                      {fleetPieData.map((entry) => <Cell key={`cell-${entry.name}`} fill={entry.color} />)}
                    </Pie>
                    <Tooltip key="tooltip-pie" />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-col gap-1.5 mt-2">
                  {fleetPieData.map(d => (
                    <div key={d.name} className="flex items-center gap-2 text-xs">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: d.color }} />
                      <span className="text-gray-600 flex-1">{d.name}</span>
                      <span className="text-gray-900">{d.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Active rentals alert */}
            {activeBookings.length > 0 && (
              <div className="bg-white rounded-2xl border p-5">
                <h3 className="text-gray-700 mb-4 flex items-center gap-2">
                  <Clock size={16} /> Active Rentals
                  {bookings.filter(b => b.status === 'overdue').length > 0 && (
                    <span className="ml-auto text-xs text-red-600 flex items-center gap-1"><AlertTriangle size={12} /> {bookings.filter(b => b.status === 'overdue').length} overdue</span>
                  )}
                </h3>
                <div className="flex flex-col gap-3">
                  {activeBookings.map(b => {
                    const v = vehicles.find(x => x.id === b.vehicleId);
                    const hoursOverdue = b.status === 'overdue'
                      ? Math.floor((Date.now() - new Date(b.endTime).getTime()) / 3600000)
                      : 0;
                    return (
                      <div key={b.id} className={`p-3 rounded-xl ${b.status === 'overdue' ? 'bg-red-50 border border-red-200' : 'bg-gray-50'}`}>
                        <div className="flex items-center gap-4">
                          {v && <img src={v.image} alt={v.name} className="w-12 h-10 rounded-lg object-cover shrink-0" />}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-gray-900">{b.customerName} · {v?.name}</p>
                            <p className="text-xs text-gray-500">
                              {b.status === 'overdue'
                                ? `Overdue by ${hoursOverdue}h ${Math.floor((Date.now() - new Date(b.endTime).getTime()) % 3600000 / 60000)}m`
                                : `Due: ${new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                            </p>
                          </div>
                          <BookingStatusBadge status={b.status} />
                        </div>
                        <div className="flex gap-2 mt-2">
                          {b.status === 'overdue' && (
                            <button
                              onClick={() => setContactBooking(b)}
                              className="flex items-center gap-1 text-xs px-3 py-1.5 border border-red-200 text-red-700 bg-white rounded-lg hover:bg-red-50"
                            >
                              <Phone size={11} /> Contact Customer
                            </button>
                          )}
                          <button
                            onClick={() => { setSelectedBooking(b); setNav('returns'); }}
                            className="ml-auto text-xs px-3 py-1.5 bg-[#030213] text-white rounded-lg"
                          >
                            Process Return
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Activity Feed */}
            {activityFeed.length > 0 && (
              <div className="bg-white rounded-2xl border p-5 mt-6">
                <h3 className="text-gray-700 mb-4 flex items-center gap-2">
                  <Activity size={16} /> Recent Activity
                </h3>
                <div className="flex flex-col divide-y">
                  {activityFeed.map((ev, i) => (
                    <div key={i} className="flex items-center gap-3 py-2.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0 ${ev.color}`}>
                        {ev.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900 truncate">{ev.text}</p>
                        <p className="text-xs text-gray-400 truncate">{ev.sub}</p>
                      </div>
                      <div className="text-xs text-gray-400 shrink-0">{timeAgo(ev.ts)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Fleet Management */}
        {nav === 'fleet' && (
          <div className="p-6 max-w-6xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-gray-900">Fleet Management</h2>
                <p className="text-xs text-gray-500">{stats.available} available · {stats.total} total</p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-[#030213] text-white text-sm rounded-xl hover:bg-gray-800 transition-colors"
              >
                <Plus size={15} /> Add Vehicle
              </button>
            </div>

            {/* Search + Filters */}
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={fleetSearch}
                  onChange={e => setFleetSearch(e.target.value)}
                  placeholder="Search name, plate, color…"
                  className="pl-8 pr-4 py-2 border border-gray-200 rounded-xl text-sm bg-white w-52 focus:outline-none focus:border-gray-400"
                />
              </div>

              <div className="flex gap-1 bg-white border rounded-xl p-1">
                {(['all', 'available', 'rented', 'overdue', 'maintenance', 'buffer'] as const).map(s => (
                  <button
                    key={s}
                    onClick={() => setFleetStatusFilter(s)}
                    className={`px-2.5 py-1 rounded-lg text-xs capitalize transition-colors ${fleetStatusFilter === s ? 'bg-[#030213] text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                  >
                    {s === 'all' ? 'All Status' : s === 'buffer' ? 'Buffer' : s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>

              <div className="flex gap-1 bg-white border rounded-xl p-1">
                {(['all', 'scooter', 'ebike', 'bicycle'] as const).map(c => (
                  <button
                    key={c}
                    onClick={() => setFleetCategoryFilter(c)}
                    className={`px-2.5 py-1 rounded-lg text-xs capitalize transition-colors ${fleetCategoryFilter === c ? 'bg-[#030213] text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                  >
                    {c === 'all' ? 'All' : c === 'ebike' ? 'E-Bike' : c.charAt(0).toUpperCase() + c.slice(1)}
                  </button>
                ))}
              </div>

              <select
                value={fleetSort}
                onChange={e => setFleetSort(e.target.value as typeof fleetSort)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-600 bg-white focus:outline-none focus:border-gray-400"
              >
                <option value="name">Sort: Name</option>
                <option value="rate">Sort: Day Rate ↑</option>
                <option value="odometer">Sort: Odometer ↓</option>
              </select>

              {(fleetSearch || fleetStatusFilter !== 'all' || fleetCategoryFilter !== 'all') && (
                <button
                  onClick={() => { setFleetSearch(''); setFleetStatusFilter('all'); setFleetCategoryFilter('all'); }}
                  className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1"
                >
                  <X size={11} /> Clear
                </button>
              )}

              <span className="text-xs text-gray-400 ml-auto">{filteredFleet.length} vehicle{filteredFleet.length !== 1 ? 's' : ''}</span>
            </div>

            {stats.overdue > 0 && (
              <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3 mb-5 text-sm text-red-700">
                <AlertTriangle size={16} />
                <span>{stats.overdue} vehicle{stats.overdue > 1 ? 's are' : ' is'} overdue. Contact the customer immediately.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredFleet.map(v => {
                const activeBooking = bookings.find(b => b.vehicleId === v.id && (b.status === 'active' || b.status === 'overdue' || b.status === 'upcoming'));
                return (
                  <div
                    key={v.id}
                    onClick={() => setSelectedVehicle(v)}
                    className={`bg-white rounded-2xl border overflow-hidden cursor-pointer hover:shadow-md transition-shadow ${v.status === 'overdue' ? 'border-red-300' : ''}`}
                  >
                    <div className="relative">
                      <img src={v.image} alt={v.name} className={`w-full h-36 object-cover ${v.status === 'maintenance' || v.status === 'buffer' ? 'grayscale' : ''}`} />
                      <div className="absolute top-2 left-2"><VehicleStatusBadge status={v.status} /></div>
                      {v.status === 'overdue' && (
                        <div className="absolute top-2 right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                          <AlertTriangle size={10} /> OVERDUE
                        </div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="text-sm text-gray-900">{v.name}</p>
                          <p className="text-xs text-gray-400">{v.plateNumber} · {v.year}</p>
                        </div>
                        <span className="text-xs text-gray-400">{v.type === 'electric' ? <Zap size={12} className="inline text-green-500" /> : v.type === 'fuel' ? <Fuel size={12} className="inline text-orange-500" /> : <Bike size={12} className="inline text-sky-500" />}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1"><Gauge size={11} /> {v.odometer.toLocaleString()} km</span>
                        {v.batteryHealth && <span className="flex items-center gap-1"><Battery size={11} className="text-green-500" /> {v.batteryHealth}%</span>}
                      </div>
                      {activeBooking && (
                        <div className="mt-2 pt-2 border-t text-xs text-gray-500">
                          <span className="text-gray-700">{activeBooking.customerName}</span> · due {new Date(activeBooking.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      )}
                      {v.status === 'buffer' && (() => {
                        const mins = bufferMinutesLeft(v);
                        return (
                          <div className="mt-2 pt-2 border-t flex items-center justify-between gap-2">
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <RefreshCw size={10} className="animate-spin" />
                              {mins !== null && mins > 0 ? `${mins}m buffer` : 'Buffer done'}
                            </span>
                            <button
                              onClick={e => { e.stopPropagation(); releaseBuffer(v); }}
                              className="text-xs px-2.5 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
                            >
                              Release
                            </button>
                          </div>
                        );
                      })()}
                      <div className="flex gap-2 mt-3">
                        {v.status !== 'buffer' && (
                          <button
                            onClick={e => { e.stopPropagation(); toggleMaintenance(v); }}
                            className={`flex-1 text-xs py-1.5 rounded-lg border transition-colors ${
                              v.status === 'maintenance'
                                ? 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                                : 'border-gray-200 text-gray-500 hover:bg-gray-50'
                            }`}
                          >
                            <Wrench size={11} className="inline mr-1" />
                            {v.status === 'maintenance' ? 'Clear Maintenance' : 'Set Maintenance'}
                          </button>
                        )}
                        <button
                          onClick={e => { e.stopPropagation(); setEditingVehicle(v); }}
                          className="px-3 py-1.5 text-xs border rounded-lg text-gray-500 hover:bg-gray-50"
                        >
                          <Pencil size={11} className="inline" />
                        </button>
                        <button
                          onClick={e => { e.stopPropagation(); setSelectedVehicle(v); }}
                          className={`${v.status === 'buffer' ? 'flex-1' : ''} px-3 py-1.5 text-xs border rounded-lg text-gray-500 hover:bg-gray-50`}
                        >
                          <Eye size={11} className="inline" /> {v.status === 'buffer' ? ' Details' : ''}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredFleet.length === 0 && (
              <div className="text-center py-16 text-gray-400">
                <p className="text-sm">No vehicles match your filters.</p>
                <button
                  onClick={() => { setFleetSearch(''); setFleetStatusFilter('all'); setFleetCategoryFilter('all'); }}
                  className="mt-2 text-xs text-gray-500 underline hover:text-gray-700"
                >
                  Clear filters
                </button>
              </div>
            )}

            {showAddModal && (
              <AddVehicleModal
                onClose={() => setShowAddModal(false)}
                onSave={onAddVehicle}
                existingCount={vehicles.length}
              />
            )}

            {showAddAddonModal && onAddAddon && (
              <AddAddonModal
                onClose={() => setShowAddAddonModal(false)}
                onSave={onAddAddon}
                existingCount={addons.length}
              />
            )}

            {editingVehicle && (
              <EditVehicleModal
                vehicle={editingVehicle}
                onClose={() => setEditingVehicle(null)}
                onSave={async (id, changes) => {
                  await onUpdateVehicle(id, changes);
                  setEditingVehicle(null);
                  setSelectedVehicle(prev => prev?.id === id ? { ...prev, ...changes } : prev);
                  toast.success('Vehicle updated.');
                }}
              />
            )}
          </div>
        )}

        {/* Bookings */}
        {nav === 'bookings' && (
          <div className="p-6 max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <h2 className="text-gray-900">All Bookings</h2>
              <div className="flex items-center gap-3">
                {/* Status filter */}
                <div className="flex gap-1 bg-white border rounded-xl p-1">
                  {(['all', 'upcoming', 'active', 'overdue', 'completed', 'cancelled'] as const).map(s => (
                    <button
                      key={s}
                      onClick={() => setBookingStatusFilter(s)}
                      className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-colors ${bookingStatusFilter === s ? 'bg-[#030213] text-white' : 'text-gray-500 hover:bg-gray-50'}`}
                    >
                      {s === 'all' ? 'All' : s}
                      {s === 'overdue' && stats.overdue > 0 && (
                        <span className="ml-1 bg-red-500 text-white rounded-full px-1">{stats.overdue}</span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search bookings…"
                    className="pl-8 pr-4 py-2 border rounded-xl text-sm bg-white w-44"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      {['Booking ID', 'Customer', 'Vehicle', 'Dates', 'Type', 'Fee', 'Deposit', 'KYC', 'Status', 'Actions'].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map((b, i) => {
                      const v = vehicles.find(x => x.id === b.vehicleId);
                      return (
                        <tr key={b.id} className={`border-b last:border-b-0 hover:bg-gray-50 ${b.status === 'overdue' ? 'bg-red-50' : ''}`}>
                          <td className="px-4 py-3 font-mono text-xs text-gray-600">{b.id}</td>
                          <td className="px-4 py-3">
                            <p className="text-gray-900 whitespace-nowrap">{b.customerName}</p>
                            <p className="text-xs text-gray-400">{b.customerEmail}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-gray-900 whitespace-nowrap">{v?.name ?? b.vehicleId}</p>
                            <p className="text-xs text-gray-400">{b.vehicleId}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                            <p>{new Date(b.startTime).toLocaleDateString()}</p>
                            <p className="text-gray-400">→ {new Date(b.endTime).toLocaleDateString()}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full capitalize">{b.rentalType}</span>
                          </td>
                          <td className="px-4 py-3 text-gray-900 whitespace-nowrap">${b.rentalFee}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              b.depositStatus === 'held' ? 'bg-blue-50 text-blue-700' :
                              b.depositStatus === 'captured' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-500'
                            }`}>{b.depositStatus}</span>
                          </td>
                          <td className="px-4 py-3">
                            {b.kycVerified ? (
                              <span className="text-xs text-emerald-600 flex items-center gap-1"><CheckCircle2 size={12} /> OK</span>
                            ) : (
                              <span className="text-xs text-amber-600 flex items-center gap-1"><AlertTriangle size={12} /> Pending</span>
                            )}
                          </td>
                          <td className="px-4 py-3"><BookingStatusBadge status={b.status} /></td>
                          <td className="px-4 py-3">
                            <div className="flex gap-1.5">
                              {b.status === 'upcoming' && (
                                <button
                                  onClick={() => {
                                    onUpdateBooking(b.id, { status: 'active', checkedOutAt: new Date().toISOString() });
                                    toast.success(`Booking ${b.id} confirmed and activated.`);
                                  }}
                                  className="text-xs px-2 py-1 bg-emerald-600 text-white rounded hover:bg-emerald-700 whitespace-nowrap"
                                  title="Confirm & Activate"
                                >
                                  Activate
                                </button>
                              )}
                              {(b.status === 'active' || b.status === 'overdue') && (
                                <button
                                  onClick={() => { setSelectedBooking(b); setNav('returns'); }}
                                  className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 whitespace-nowrap"
                                  title="Process Return"
                                >
                                  Return
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedBooking(b)}
                                className="text-xs px-2 py-1 border rounded hover:bg-gray-50 whitespace-nowrap"
                                title="View Details"
                              >
                                Details
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Fulfillment */}
        {nav === 'fulfillment' && (
          <div className="p-6 max-w-5xl">
            <h2 className="text-gray-900 mb-6">Customer Fulfillment</h2>

            {/* Upcoming pickups */}
            <div className="mb-8">
              <h3 className="text-gray-700 mb-4 flex items-center gap-2"><Users size={16} /> Upcoming Pickups ({upcomingBookings.length})</h3>
              {upcomingBookings.length === 0 ? (
                <div className="bg-white rounded-2xl border p-8 text-center text-gray-400">No upcoming pickups.</div>
              ) : (
                <div className="flex flex-col gap-4">
                  {upcomingBookings.map(b => {
                    const v = vehicles.find(x => x.id === b.vehicleId);
                    const faMap = fulfillmentAddons[b.id] ?? {};
                    const effectiveAddons: Record<string, number> = {};
                    b.addons.forEach(ba => {
                      effectiveAddons[ba.addonId] = ba.qty;
                    });
                    Object.entries(faMap).forEach(([addonId, qty]) => {
                      if (qty === 0) {
                        delete effectiveAddons[addonId];
                      } else {
                        effectiveAddons[addonId] = qty;
                      }
                    });

                    function toggleFulfillmentAddon(addonId: string) {
                      setFulfillmentAddons(prev => {
                        const bookingMap = { ...(prev[b.id] ?? {}) };
                        const currentlyActive = !!effectiveAddons[addonId];
                        bookingMap[addonId] = currentlyActive ? 0 : 1;
                        return { ...prev, [b.id]: bookingMap };
                      });
                    }

                    const addonList = Object.entries(effectiveAddons).map(([addonId, qty]) => ({ addonId, qty }));
                    return (
                      <div key={b.id} className="bg-white rounded-2xl border p-5">
                        <div className="flex gap-4">
                          {v && <img src={v.image} alt={v.name} className="w-20 h-16 rounded-xl object-cover shrink-0" />}
                          <div className="flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-gray-900">{b.customerName}</p>
                                <p className="text-xs text-gray-500">{b.customerEmail} · {b.customerPhone}</p>
                              </div>
                              {b.kycVerified ? (
                                <span className="text-xs text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full flex items-center gap-1 shrink-0">
                                  <Shield size={11} /> KYC Verified
                                </span>
                              ) : (
                                <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full flex items-center gap-1 shrink-0">
                                  <AlertTriangle size={11} /> KYC Pending
                                </span>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-500">
                              <span>{v?.name} · {b.id}</span>
                              <span>Pickup: {new Date(b.startTime).toLocaleString()}</span>
                              <span>${b.rentalFee} + ${b.depositAmount} deposit</span>
                            </div>
                            <div className="mt-3 border border-dashed border-gray-200 rounded-xl p-3 bg-gray-50">
                              <p className="text-xs text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                                <Package size={10} /> Add-ons at Pickup
                              </p>
                              {addons.length === 0 ? (
                                <p className="text-xs text-gray-400">No add-ons in inventory.</p>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {addons.map(a => {
                                    const isActive = !!effectiveAddons[a.id];
                                    const stockAvail = a.totalStock - a.rented + (b.addons.find(x => x.addonId === a.id)?.qty ?? 0);
                                    const canAdd = stockAvail > 0 || isActive;
                                    return (
                                      <button
                                        key={a.id}
                                        onClick={() => canAdd && toggleFulfillmentAddon(a.id)}
                                        disabled={!canAdd}
                                        title={!canAdd ? 'Out of stock' : isActive ? 'Click to remove' : 'Click to add'}
                                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-all ${
                                          isActive
                                            ? 'border-[#030213] bg-[#030213] text-white'
                                            : !canAdd
                                            ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed'
                                            : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
                                        }`}
                                      >
                                        <Package size={10} />
                                        {a.name}
                                        {isActive && <span className="ml-0.5 opacity-70">✓</span>}
                                        {!isActive && canAdd && <span className="text-gray-400 ml-0.5">${a.pricePerDay}/day</span>}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                              {addonList.length > 0 && (
                                <div className="mt-2 flex gap-2 flex-wrap">
                                  {addonList.map(ba => {
                                    const a = addons.find(x => x.id === ba.addonId);
                                    return (
                                      <span key={ba.addonId} className="text-xs bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                                        <Package size={9} className="inline mr-0.5" />{a?.name ?? ba.addonId} ×{ba.qty}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                            {b.addons.length > 0 && (
                              <div className="mt-2 flex gap-2 flex-wrap">
                                {b.addons.map(ba => {
                                  const a = addons.find(x => x.id === ba.addonId);
                                  return (
                                    <span key={ba.addonId} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                      <Package size={10} className="inline mr-1" />{a?.name ?? ba.addonId} ×{ba.qty}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            <div className="mt-3 flex gap-2 flex-wrap">
                              {!b.kycVerified && (
                                <button
                                  onClick={() => {
                                    onUpdateBooking(b.id, { kycVerified: true, kycDocType: "Driver's License (Admin Verified)" });
                                    toast.success(`KYC approved for ${b.customerName}.`);
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs hover:bg-blue-700"
                                >
                                  <Shield size={11} /> Approve KYC
                                </button>
                              )}
                                <button
                                  onClick={() => {
                                    onUpdateBooking(b.id, {
                                      status: 'active',
                                      checkedOutAt: new Date().toISOString(),
                                      addons: addonList,
                                    });
                                    setFulfillmentAddons(prev => {
                                      const next = { ...prev };
                                      delete next[b.id];
                                      return next;
                                    });
                                    toast.success(`${b.customerName} checked out. Booking ${b.id} is now active.`);
                                  }}
                                  disabled={!b.kycVerified}
                                title={!b.kycVerified ? 'KYC must be verified before checkout' : ''}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <CheckCircle2 size={11} /> Check Out
                              </button>
                              <button
                                onClick={() => {
                                  onUpdateBooking(b.id, { status: 'cancelled' });
                                  toast.success(`Booking ${b.id} cancelled.`);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 rounded-lg text-xs"
                              >
                                <XCircle size={11} /> Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Add-on inventory */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-4">
                <h3 className="text-gray-700 flex items-center gap-2"><Package size={16} /> Add-On Inventory</h3>
                {onAddAddon && (
                  <button
                    onClick={() => setShowAddAddonModal(true)}
                    className="flex items-center gap-2 px-3 py-2 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 transition-colors"
                  >
                    <Plus size={14} /> Add Add-on
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {addons.map(a => {
                  const available = a.totalStock - a.rented;
                  const pct = Math.min(100, (a.rented / Math.max(1, a.totalStock)) * 100);
                  return (
                    <div key={a.id} className="bg-white rounded-2xl border p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="text-sm text-gray-900">{a.name}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{a.description}</p>
                        </div>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500 mb-2">
                        <span className={available === 0 ? 'text-red-600 font-medium' : ''}>{available} available</span>
                        <span>{a.rented} rented / {a.totalStock} total</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden mb-3">
                        <div
                          className={`h-full rounded-full transition-all ${pct > 80 ? 'bg-red-400' : pct > 50 ? 'bg-amber-400' : 'bg-emerald-400'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {onUpdateAddon && (
                        <>
                          {/* Pricing */}
                          <div className="mb-3 pb-3 border-b">
                            <p className="text-xs text-gray-400 mb-2">Pricing</p>
                            <div>
                              <label className="text-xs text-gray-500 mb-1 block">Day Rate ($)</label>
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={a.pricePerDay}
                                onChange={e => {
                                  const val = parseFloat(e.target.value);
                                  if (!isNaN(val) && val >= 0) {
                                    onUpdateAddon(a.id, { pricePerDay: val });
                                    toast.success(`${a.name} day rate updated to $${val}`);
                                  }
                                }}
                                className="w-full border rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:border-gray-400"
                              />
                            </div>
                          </div>
                          {/* Stock adjustment */}
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-gray-400">Adjust stock</p>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => {
                                  const next = Math.max(a.rented, a.totalStock - 1);
                                  if (next !== a.totalStock) onUpdateAddon(a.id, { totalStock: next });
                                }}
                                className="w-7 h-7 rounded-lg border text-gray-600 hover:bg-gray-50 flex items-center justify-center text-base"
                                title="Decrease stock"
                              >−</button>
                              <span className="text-sm text-gray-900 w-6 text-center">{a.totalStock}</span>
                              <button
                                onClick={() => onUpdateAddon(a.id, { totalStock: a.totalStock + 1 })}
                                className="w-7 h-7 rounded-lg border text-gray-600 hover:bg-gray-50 flex items-center justify-center text-base"
                                title="Increase stock"
                              >+</button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Schedule - Daily View */}
        {nav === 'schedule' && (() => {
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          const selectedDay = new Date(today);
          selectedDay.setDate(today.getDate() + weekOffset);

          const isToday = selectedDay.toDateString() === new Date().toDateString();

          const dayStart = new Date(selectedDay); dayStart.setHours(0, 0, 0, 0);
          const dayEnd = new Date(selectedDay); dayEnd.setHours(23, 59, 59, 999);

          // Get all events (pickups and returns) for the selected day
          interface ScheduleEvent {
            id: string;
            booking: Booking;
            type: 'pickup' | 'return';
            time: Date;
            vehicle?: Vehicle;
          }

          const dayEvents: ScheduleEvent[] = [];

          bookings.forEach(b => {
            if (b.status === 'cancelled') return;

            const startTime = new Date(b.startTime);
            const endTime = new Date(b.endTime);
            const v = vehicles.find(x => x.id === b.vehicleId);

            // Check if pickup is on this day
            if (startTime >= dayStart && startTime <= dayEnd) {
              dayEvents.push({ id: `${b.id}-pickup`, booking: b, type: 'pickup', time: startTime, vehicle: v });
            }

            // Check if return is on this day
            if (endTime >= dayStart && endTime <= dayEnd) {
              dayEvents.push({ id: `${b.id}-return`, booking: b, type: 'return', time: endTime, vehicle: v });
            }
          });

          // Sort events by time
          dayEvents.sort((a, b) => a.time.getTime() - b.time.getTime());

          const statusConfig: Record<string, { label: string; bg: string; text: string; dot: string }> = {
            upcoming: { label: 'Upcoming', bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500' },
            active: { label: 'Active', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500' },
            overdue: { label: 'Overdue', bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500' },
            completed: { label: 'Completed', bg: 'bg-gray-50', text: 'text-gray-600', dot: 'bg-gray-400' },
          };

          // Quick stats for the day
          const pickupCount = dayEvents.filter(e => e.type === 'pickup').length;
          const returnCount = dayEvents.filter(e => e.type === 'return').length;
          const overdueCount = dayEvents.filter(e => e.booking.status === 'overdue').length;

          return (
            <div className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-gray-900">Daily Schedule</h2>
                  <p className="text-xs text-gray-500">
                    {selectedDay.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setWeekOffset(w => w - 1)}
                    className="p-2 border rounded-xl hover:bg-gray-50"
                    title="Previous day"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setWeekOffset(0)}
                    className="px-4 py-2 text-sm border rounded-xl hover:bg-gray-50"
                  >
                    Today
                  </button>
                  <button
                    onClick={() => setWeekOffset(w => w + 1)}
                    className="p-2 border rounded-xl hover:bg-gray-50"
                    title="Next day"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="bg-white rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Total Events</p>
                      <p className="text-2xl text-gray-900">{dayEvents.length}</p>
                    </div>
                    <CalendarDays size={20} className="text-gray-300" />
                  </div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Pickups</p>
                      <p className="text-2xl text-blue-600">{pickupCount}</p>
                    </div>
                    <ArrowUpRight size={20} className="text-blue-300" />
                  </div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Returns</p>
                      <p className="text-2xl text-violet-600">{returnCount}</p>
                    </div>
                    <ArrowLeftRight size={20} className="text-violet-300" />
                  </div>
                </div>
                <div className="bg-white rounded-xl border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Overdue</p>
                      <p className="text-2xl text-red-600">{overdueCount}</p>
                    </div>
                    <AlertTriangle size={20} className="text-red-300" />
                  </div>
                </div>
              </div>

              {/* Events Table */}
              <div className="bg-white rounded-2xl border overflow-hidden">
                {dayEvents.length === 0 ? (
                  <div className="p-12 text-center text-gray-400">
                    <CalendarX size={40} className="mx-auto mb-3 text-gray-200" />
                    <p className="text-sm">No events scheduled for this day</p>
                  </div>
                ) : (
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider w-24">Time</th>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider w-28">Event</th>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider w-32">Booking ID</th>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider">Vehicle</th>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider">Customer</th>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider w-32">Duration</th>
                        <th className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider w-28">Status</th>
                        <th className="text-right px-4 py-3 text-xs text-gray-500 uppercase tracking-wider w-32">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {dayEvents.map(event => {
                        const { booking: b, type, time, vehicle: v } = event;
                        const cfg = statusConfig[b.status] ?? statusConfig.completed;

                        const duration = (() => {
                          const start = new Date(b.startTime);
                          const end = new Date(b.endTime);
                          const hours = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60));
                          if (hours < 24) return `${hours}h`;
                          const days = Math.ceil(hours / 24);
                          return `${days}d`;
                        })();

                        return (
                          <tr key={event.id} className={`hover:bg-gray-50 ${b.status === 'overdue' ? 'bg-red-50/30' : ''}`}>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              {time.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-4 py-3">
                              {type === 'pickup' ? (
                                <span className="inline-flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg font-medium">
                                  <ArrowUpRight size={12} /> Pickup
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs text-violet-700 bg-violet-50 px-2.5 py-1 rounded-lg font-medium">
                                  <ArrowLeftRight size={12} /> Return
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs font-mono text-gray-500">{b.id}</span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {v && <img src={v.image} alt="" className="w-12 h-10 rounded-lg object-cover" />}
                                <div>
                                  <p className="text-sm text-gray-900">{v?.name ?? b.vehicleId}</p>
                                  <p className="text-xs text-gray-400">{v?.plateNumber}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-sm text-gray-900">{b.customerName}</p>
                              <p className="text-xs text-gray-400">{b.customerPhone}</p>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              {duration}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg ${cfg.bg} ${cfg.text}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                                {cfg.label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => { setSelectedBooking(b); setNav('bookings'); }}
                                  className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-500 hover:text-gray-700"
                                  title="View details"
                                >
                                  <Eye size={14} />
                                </button>
                                {type === 'pickup' && b.status === 'upcoming' && (
                                  <button
                                    onClick={() => {
                                      if (confirm(`Start rental for ${b.customerName}?`)) {
                                        onUpdateBooking(b.id, {
                                          status: 'active',
                                          checkedOutAt: new Date().toISOString(),
                                        });
                                        toast.success('Rental started');
                                      }
                                    }}
                                    className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-xs font-medium"
                                    title="Start rental"
                                  >
                                    Start
                                  </button>
                                )}
                                {type === 'return' && (b.status === 'active' || b.status === 'overdue') && (
                                  <button
                                    onClick={() => {
                                      setSelectedBooking(b);
                                      setNav('returns');
                                    }}
                                    className="px-3 py-1.5 bg-violet-50 text-violet-700 hover:bg-violet-100 rounded-lg text-xs font-medium"
                                    title="Process return"
                                  >
                                    Return
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Legend */}
              <div className="flex items-center gap-5 mt-4 text-xs text-gray-500">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500" /> Upcoming</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Active</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500" /> Overdue</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-gray-400" /> Completed</span>
              </div>
            </div>
          );
        })()}

        {/* Returns */}
        {nav === 'returns' && (
          <div className="p-6 max-w-5xl">
            <h2 className="text-gray-900 mb-6">Returns & Deposit Resolution</h2>

            {activeBookings.length === 0 ? (
              <div className="bg-white rounded-2xl border p-12 text-center text-gray-400">
                <ArrowLeftRight size={40} className="mx-auto mb-3 text-gray-200" />
                No active rentals to process.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {activeBookings.map(b => {
                  const v = vehicles.find(x => x.id === b.vehicleId);
                  const isSelected = selectedBooking?.id === b.id;
                  return (
                    <div key={b.id} className={`bg-white rounded-2xl border transition-all ${b.status === 'overdue' ? 'border-red-300' : ''} ${isSelected ? 'ring-2 ring-[#030213]' : ''}`}>
                      <div className="p-5 border-b flex gap-4">
                        {v && <img src={v.image} alt={v.name} className="w-16 h-14 rounded-xl object-cover shrink-0" />}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-gray-900">{b.customerName}</p>
                            <BookingStatusBadge status={b.status} />
                          </div>
                          <p className="text-xs text-gray-500">{v?.name} · {b.id}</p>
                          <p className="text-xs text-gray-500 mt-0.5">Due: {new Date(b.endTime).toLocaleString()}</p>
                          <div className="flex gap-4 mt-1 text-xs text-gray-400">
                            <span><Camera size={11} className="inline mr-0.5" /> {b.preRidePhotos}/3 pre-ride photos</span>
                            <span><DollarSign size={11} className="inline mr-0.5" /> ${b.depositAmount} held</span>
                          </div>
                        </div>
                      </div>

                      {isSelected ? (
                        <div className="p-5 flex flex-col gap-4">
                          {/* Late fee indicator */}
                          {(() => {
                            const endTime = new Date(b.endTime).getTime();
                            const now = Date.now();
                            const lateMs = now - endTime;
                            const lateHours = lateMs / (1000 * 60 * 60);
                            const lateFee = lateHours > 2 ? 10 : lateHours > 1 ? 5 : 0;

                            if (lateFee > 0) {
                              return (
                                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                                  <p className="text-sm text-amber-900 font-medium flex items-center gap-2">
                                    <AlertTriangle size={14} /> Late Return Detected
                                  </p>
                                  <p className="text-xs text-amber-700 mt-1">
                                    {Math.floor(lateHours)} hour(s) late. Late fee: <span className="font-semibold">${lateFee}</span>
                                  </p>
                                </div>
                              );
                            }
                            return null;
                          })()}

                          {/* Post-ride photos */}
                          <div>
                            <p className="text-xs text-gray-500 mb-2 flex items-center gap-1"><Camera size={12} /> Post-ride photos (auto-uploaded)</p>
                            <div className="flex gap-2">
                              {['Front', 'Rear', 'Left'].map(label => (
                                <div key={label} className="flex-1 aspect-video bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-center text-xs text-emerald-600">
                                  <CheckCircle2 size={14} className="mr-1" />{label}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Telemetry update */}
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-xs text-gray-500 mb-1 block">New Odometer (km)</label>
                              <input
                                value={returnForm.odometer}
                                onChange={e => setReturnForm(p => ({ ...p, odometer: e.target.value }))}
                                placeholder={String(v?.odometer ?? 0)}
                                className="w-full border rounded-lg px-3 py-2 text-sm"
                              />
                            </div>
                            {v?.batteryHealth && (
                              <div>
                                <label className="text-xs text-gray-500 mb-1 block">Battery Health (%)</label>
                                <input
                                  value={returnForm.battery}
                                  onChange={e => setReturnForm(p => ({ ...p, battery: e.target.value }))}
                                  placeholder={String(v.batteryHealth)}
                                  className="w-full border rounded-lg px-3 py-2 text-sm"
                                />
                              </div>
                            )}
                          </div>

                          {/* Damage */}
                          <div>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={returnForm.damage}
                                onChange={e => setReturnForm(p => ({ ...p, damage: e.target.checked }))}
                                className="rounded"
                              />
                              <span className="text-sm text-gray-700">Damage Reported</span>
                            </label>
                            {returnForm.damage && (
                              <div className="mt-2">
                                <label className="text-xs text-gray-500 mb-1 block">Damage Amount ($)</label>
                                <input
                                  type="number"
                                  value={returnForm.amount}
                                  onChange={e => setReturnForm(p => ({ ...p, amount: Number(e.target.value) }))}
                                  className="border rounded-lg px-3 py-2 text-sm w-32"
                                />
                              </div>
                            )}
                          </div>

                          {/* Notes */}
                          <div>
                            <label className="text-xs text-gray-500 mb-1 block">Return Notes</label>
                            <textarea
                              value={returnForm.notes}
                              onChange={e => setReturnForm(p => ({ ...p, notes: e.target.value }))}
                              rows={2}
                              placeholder="Optional return notes…"
                              className="w-full border rounded-lg px-3 py-2 text-sm resize-none"
                            />
                          </div>

                          {/* Deposit actions */}
                          <div className="border-t pt-4">
                            <p className="text-xs text-gray-500 mb-3">Stripe Deposit Resolution</p>
                            <div className="grid grid-cols-2 gap-3">
                              <button
                                onClick={() => processReturn(b, 'void')}
                                className="py-2.5 rounded-xl text-sm border border-emerald-300 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 flex items-center justify-center gap-2"
                              >
                                <CheckCircle2 size={15} /> Void Deposit
                              </button>
                              <button
                                onClick={() => processReturn(b, 'capture')}
                                className="py-2.5 rounded-xl text-sm bg-red-600 text-white hover:bg-red-700 flex items-center justify-center gap-2"
                              >
                                <XCircle size={15} /> Capture Deposit
                              </button>
                            </div>
                            <p className="text-xs text-gray-400 mt-2 text-center">
                              Void = release to customer · Capture = charge for damages
                            </p>
                          </div>

                          <button onClick={() => setSelectedBooking(null)} className="text-xs text-gray-400 hover:text-gray-600 text-center">Cancel</button>
                        </div>
                      ) : (
                        <div className="p-4">
                          <button
                            onClick={() => { setSelectedBooking(b); setReturnForm({ notes: '', damage: false, amount: 0, odometer: '', battery: '' }); }}
                            className="w-full py-2.5 bg-[#030213] text-white rounded-xl text-sm flex items-center justify-center gap-2"
                          >
                            <ArrowLeftRight size={15} /> Process Return
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Revenue */}
        {nav === 'revenue' && (
          <div className="p-6 max-w-5xl">
            <h2 className="text-gray-900 mb-6">Revenue & Analytics</h2>
            <div className="grid grid-cols-3 gap-4 mb-8">
              <StatCard
                label="Total Revenue"
                value={`$${stats.revenue.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
                sub={`${stats.completedCount} completed rental${stats.completedCount !== 1 ? 's' : ''}`}
                icon={<TrendingUp size={20} className="text-emerald-600" />}
                color="bg-emerald-100"
              />
              <StatCard
                label="Avg. per Rental"
                value={`$${stats.avgRevenue.toFixed(0)}`}
                sub={`${stats.avgDays.toFixed(1)} day avg. duration`}
                icon={<DollarSign size={20} className="text-blue-600" />}
                color="bg-blue-100"
              />
              <StatCard
                label="Fleet Utilization"
                value={`${stats.total > 0 ? Math.round(((stats.rented + stats.overdue) / stats.total) * 100) : 0}%`}
                sub={`${stats.rented + stats.overdue} of ${stats.total} vehicles rented`}
                icon={<ArrowUpRight size={20} className="text-gray-600" />}
                color="bg-gray-100"
              />
            </div>
            <div className="bg-white rounded-2xl border p-6 mb-6">
              <h3 className="text-gray-700 mb-4">Daily Revenue — This Week</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={revenueData} barSize={36}>
                  <XAxis key="xaxis-a" dataKey="day" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
                  <YAxis key="yaxis-a" tick={{ fontSize: 12, fill: '#9ca3af' }} axisLine={false} tickLine={false} tickFormatter={v => `$${v}`} />
                  <Tooltip key="tooltip-a" formatter={(v: number) => [`$${v}`, 'Revenue']} cursor={{ fill: '#f9fafb' }} />
                  <Bar key="bar-a" name="Revenue" dataKey="revenue" fill="#030213" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="bg-white rounded-2xl border overflow-hidden">
              <div className="px-5 py-4 border-b">
                <h3 className="text-gray-700">Completed Rentals</h3>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    {['Booking', 'Customer', 'Vehicle', 'Period', 'Fee', 'Deposit'].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {bookings.filter(b => b.status === 'completed').map(b => {
                    const v = vehicles.find(x => x.id === b.vehicleId);
                    return (
                      <tr key={b.id} className="border-b last:border-b-0">
                        <td className="px-4 py-3 font-mono text-xs text-gray-600">{b.id}</td>
                        <td className="px-4 py-3 text-sm text-gray-900">{b.customerName}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">{v?.name}</td>
                        <td className="px-4 py-3 text-xs text-gray-500">
                          {new Date(b.startTime).toLocaleDateString()} – {new Date(b.endTime).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">${b.rentalFee}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${b.depositStatus === 'voided' ? 'bg-gray-100 text-gray-500' : 'bg-red-50 text-red-600'}`}>
                            {b.depositStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Vehicle Detail Drawer */}
      {selectedVehicle && nav === 'fleet' && (
        <div className="w-72 bg-white border-l overflow-y-auto shrink-0">
          <div className="flex items-center justify-between p-4 border-b">
            <h3 className="text-sm text-gray-900">Vehicle Details</h3>
            <button onClick={() => { setSelectedVehicle(null); setConfirmDeleteVehicle(null); }} className="p-1 hover:bg-gray-100 rounded-lg"><X size={16} /></button>
          </div>
          <img src={selectedVehicle.image} alt={selectedVehicle.name} className="w-full h-40 object-cover" />
          <div className="p-4 flex flex-col gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-gray-900">{selectedVehicle.name}</p>
                <VehicleStatusBadge status={selectedVehicle.status} />
              </div>
              <p className="text-xs text-gray-400">{selectedVehicle.plateNumber} · {selectedVehicle.year} · {selectedVehicle.color}</p>
            </div>

            <div className="flex flex-col gap-2 text-sm">
              {selectedVehicle.engineSize && <div className="flex justify-between"><span className="text-gray-500">Engine</span><span className="text-gray-900">{selectedVehicle.engineSize}</span></div>}
              {selectedVehicle.batteryRange && <div className="flex justify-between"><span className="text-gray-500">Range</span><span className="text-gray-900">{selectedVehicle.batteryRange} km</span></div>}
              {selectedVehicle.batteryHealth && <div className="flex justify-between"><span className="text-gray-500">Battery Health</span><span className="text-gray-900">{selectedVehicle.batteryHealth}%</span></div>}
              <div className="flex justify-between"><span className="text-gray-500">Odometer</span><span className="text-gray-900">{selectedVehicle.odometer.toLocaleString()} km</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Max Speed</span><span className="text-gray-900">{selectedVehicle.maxSpeed > 0 ? `${selectedVehicle.maxSpeed} km/h` : 'Manual'}</span></div>
              <div className="flex justify-between"><span className="text-gray-500">Last Service</span><span className="text-gray-900">{selectedVehicle.lastMaintenance}</span></div>
            </div>

            <div className="border-t pt-3">
              <p className="text-xs text-gray-500 mb-2">Pricing</p>
              <div className="flex justify-between text-sm"><span className="text-gray-500">Day Rate</span><span className="text-gray-900">${selectedVehicle.dailyRate}</span></div>
              <div className="flex justify-between text-sm"><span className="text-gray-500">Deposit</span><span className="text-gray-900">${selectedVehicle.depositAmount}</span></div>
            </div>

            <button
              onClick={() => setEditingVehicle(selectedVehicle)}
              className="w-full py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 border border-gray-200 text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Pencil size={15} /> Edit Vehicle
            </button>

            {(() => {
              const hasActive = bookings.some(b => b.vehicleId === selectedVehicle.id && (b.status === 'active' || b.status === 'upcoming' || b.status === 'overdue'));
              if (confirmDeleteVehicle?.id === selectedVehicle.id) {
                return (
                  <div className="border border-red-200 rounded-xl p-3 bg-red-50">
                    <p className="text-xs text-red-700 mb-2.5 text-center">Remove <span className="font-medium">{selectedVehicle.name}</span> from the fleet? This cannot be undone.</p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setConfirmDeleteVehicle(null)}
                        className="flex-1 py-1.5 text-xs border border-gray-200 rounded-lg text-gray-600 hover:bg-white transition-colors"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => {
                          onDeleteVehicle?.(selectedVehicle.id);
                          setSelectedVehicle(null);
                          setConfirmDeleteVehicle(null);
                          toast.success(`${selectedVehicle.name} removed from the fleet.`);
                        }}
                        className="flex-1 py-1.5 text-xs bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                      >
                        Yes, Remove
                      </button>
                    </div>
                  </div>
                );
              }
              return (
                <button
                  onClick={() => hasActive ? toast.error('Cannot remove a vehicle with active or upcoming bookings.') : setConfirmDeleteVehicle(selectedVehicle)}
                  className={`w-full py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 border transition-colors ${hasActive ? 'border-gray-100 text-gray-300 cursor-not-allowed' : 'border-red-200 text-red-600 hover:bg-red-50'}`}
                >
                  <Trash2 size={15} /> Remove Vehicle
                </button>
              );
            })()}

            {selectedVehicle.status === 'buffer' ? (
              <button
                onClick={() => releaseBuffer(selectedVehicle)}
                className="w-full py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <RefreshCw size={15} /> Release from Buffer
              </button>
            ) : (
              <button
                onClick={() => toggleMaintenance(selectedVehicle)}
                className={`w-full py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 border transition-colors ${
                  selectedVehicle.status === 'maintenance'
                    ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Wrench size={15} />
                {selectedVehicle.status === 'maintenance' ? 'Mark as Available' : 'Set Maintenance Mode'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking && nav === 'bookings' && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b">
              <h3>Booking {selectedBooking.id}</h3>
              <button onClick={() => setSelectedBooking(null)} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
            </div>
            <div className="p-5 flex flex-col gap-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-gray-900">{selectedBooking.customerName}</p>
                  <p className="text-xs text-gray-500">{selectedBooking.customerEmail}</p>
                  <p className="text-xs text-gray-500">{selectedBooking.customerPhone}</p>
                </div>
                <BookingStatusBadge status={selectedBooking.status} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 mb-1">Vehicle</p>
                  <p className="text-gray-900">{vehicles.find(v => v.id === selectedBooking.vehicleId)?.name ?? selectedBooking.vehicleId}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 mb-1">Rental Type</p>
                  <p className="text-gray-900 capitalize">{selectedBooking.rentalType}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 mb-1">Start</p>
                  <p className="text-gray-900">{new Date(selectedBooking.startTime).toLocaleString()}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 mb-1">End</p>
                  <p className="text-gray-900">{new Date(selectedBooking.endTime).toLocaleString()}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 mb-1">Rental Fee</p>
                  <p className="text-gray-900">${selectedBooking.rentalFee}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-3">
                  <p className="text-xs text-gray-500 mb-1">Deposit</p>
                  <p className="text-gray-900">${selectedBooking.depositAmount} <span className={`text-xs ${selectedBooking.depositStatus === 'held' ? 'text-blue-600' : selectedBooking.depositStatus === 'voided' ? 'text-gray-400' : 'text-red-600'}`}>({selectedBooking.depositStatus})</span></p>
                </div>
              </div>

              <div className="border-t pt-4 grid grid-cols-3 gap-3 text-sm">
                <div className="text-center">
                  <div className={`w-8 h-8 rounded-full mx-auto mb-1 flex items-center justify-center ${selectedBooking.kycVerified ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                    <Shield size={14} />
                  </div>
                  <p className="text-xs text-gray-500">KYC</p>
                  <p className="text-xs text-gray-900">{selectedBooking.kycVerified ? 'Verified' : 'Pending'}</p>
                </div>
                <div className="text-center">
                  <div className={`w-8 h-8 rounded-full mx-auto mb-1 flex items-center justify-center ${selectedBooking.preRidePhotos >= 3 ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                    <Camera size={14} />
                  </div>
                  <p className="text-xs text-gray-500">Pre-Ride</p>
                  <p className="text-xs text-gray-900">{selectedBooking.preRidePhotos}/3 photos</p>
                </div>
                <div className="text-center">
                  <div className={`w-8 h-8 rounded-full mx-auto mb-1 flex items-center justify-center ${selectedBooking.qrScanned ? 'bg-emerald-100 text-emerald-600' : 'bg-gray-100 text-gray-400'}`}>
                    <CheckCircle2 size={14} />
                  </div>
                  <p className="text-xs text-gray-500">QR Scan</p>
                  <p className="text-xs text-gray-900">{selectedBooking.qrScanned ? 'Scanned' : 'Not yet'}</p>
                </div>
              </div>

              <div className="text-xs text-gray-400 space-y-1 pt-2 border-t">
                <p><span className="text-gray-500">Stripe Payment:</span> {selectedBooking.stripePaymentId}</p>
                <p><span className="text-gray-500">Stripe Deposit:</span> {selectedBooking.stripeDepositId}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Contact Customer Modal */}
      {contactBooking && (() => {
        const b = contactBooking;
        const v = vehicles.find(x => x.id === b.vehicleId);
        const hoursLate = Math.max(0, Math.floor((Date.now() - new Date(b.endTime).getTime()) / 3600000));
        const lateFee = hoursLate >= 2 ? 10 : hoursLate >= 1 ? 5 : 0;

        const smsTemplate = `Hi ${b.customerName.split(' ')[0]}, this is RentalCo. Your rental of the ${v?.name ?? 'vehicle'} (${b.id}) was due at ${new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. You are currently ${hoursLate}h overdue${lateFee > 0 ? ` — a $${lateFee} late fee applies` : ''}. Please return the vehicle ASAP or call us to arrange an extension.`;

        const emailTemplate = `Subject: Overdue Rental — ${b.id}\n\nDear ${b.customerName},\n\nYour rental of the ${v?.name ?? 'vehicle'} (booking ${b.id}) was due at ${new Date(b.endTime).toLocaleString()}.\n\nYou are currently ${hoursLate} hour(s) overdue.${lateFee > 0 ? ` A late fee of $${lateFee} has been applied to your account.` : ''}\n\nPlease return the vehicle immediately or contact us to discuss an extension.\n\nThank you,\nRentalCo Team`;

        return (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setContactBooking(null)}>
            <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-5 border-b">
                <div>
                  <h3 className="text-gray-900">Contact Customer</h3>
                  <p className="text-xs text-red-600 mt-0.5">{b.id} · {hoursLate}h overdue</p>
                </div>
                <button onClick={() => setContactBooking(null)} className="p-1.5 hover:bg-gray-100 rounded-lg"><X size={18} /></button>
              </div>

              <div className="p-5 flex flex-col gap-4">
                {/* Customer info */}
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <p className="text-gray-900 mb-2">{b.customerName}</p>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <Phone size={14} className="text-gray-400 shrink-0" />
                        <span className="font-mono">{b.customerPhone}</span>
                      </div>
                      <button
                        onClick={() => copyToClipboard(b.customerPhone, 'phone')}
                        className="text-xs px-2 py-1 bg-white border rounded-lg hover:bg-gray-50 shrink-0"
                      >
                        {copiedField === 'phone' ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-sm text-gray-700">
                        <Mail size={14} className="text-gray-400 shrink-0" />
                        <span className="truncate">{b.customerEmail}</span>
                      </div>
                      <button
                        onClick={() => copyToClipboard(b.customerEmail, 'email')}
                        className="text-xs px-2 py-1 bg-white border rounded-lg hover:bg-gray-50 shrink-0"
                      >
                        {copiedField === 'email' ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick-dial / email buttons */}
                <div className="grid grid-cols-2 gap-3">
                  <a
                    href={`tel:${b.customerPhone}`}
                    className="flex items-center justify-center gap-2 py-2.5 bg-emerald-600 text-white rounded-xl text-sm hover:bg-emerald-700"
                  >
                    <Phone size={15} /> Call Now
                  </a>
                  <a
                    href={`mailto:${b.customerEmail}?subject=Overdue%20Rental%20${b.id}`}
                    className="flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white rounded-xl text-sm hover:bg-blue-700"
                  >
                    <Mail size={15} /> Send Email
                  </a>
                </div>

                {/* SMS template */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs text-gray-500">SMS Template</p>
                    <button
                      onClick={() => copyToClipboard(smsTemplate, 'sms')}
                      className="text-xs px-2 py-1 border rounded-lg hover:bg-gray-50"
                    >
                      {copiedField === 'sms' ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="bg-gray-50 border rounded-xl p-3 text-xs text-gray-700 leading-relaxed">{smsTemplate}</div>
                </div>

                {/* Email template */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs text-gray-500">Email Template</p>
                    <button
                      onClick={() => copyToClipboard(emailTemplate, 'emailbody')}
                      className="text-xs px-2 py-1 border rounded-lg hover:bg-gray-50"
                    >
                      {copiedField === 'emailbody' ? '✓ Copied' : 'Copy'}
                    </button>
                  </div>
                  <pre className="bg-gray-50 border rounded-xl p-3 text-xs text-gray-700 leading-relaxed whitespace-pre-wrap font-sans">{emailTemplate}</pre>
                </div>

                <button onClick={() => setContactBooking(null)} className="w-full py-2.5 border rounded-xl text-sm text-gray-600 hover:bg-gray-50">
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
