"use client";

import { useState } from 'react';
import { Bike, Mail, Lock, Eye, EyeOff, ShieldCheck, Users, AlertCircle, Check, ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '../../utils/supabase/client';
import type { UserRole } from '../../utils/supabase/client';
import { projectId, publicAnonKey } from '../../../utils/supabase/info';

type AuthMode = 'landing' | 'login' | 'signup' | 'verify';

const ADMIN_CODE = 'ADMIN2026';
const API = `https://${projectId}.supabase.co/functions/v1/server/make-server-ec8c9f11`;
const API_HEADERS = { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` };

interface RoleCardProps {
  role: UserRole;
  selected: boolean;
  onSelect: () => void;
}

function RoleCard({ role, selected, onSelect }: RoleCardProps) {
  const isAdmin = role === 'admin';
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`relative flex flex-col items-start gap-3 p-5 rounded-2xl border-2 text-left transition-all w-full ${
        selected ? 'border-[#030213] bg-gray-50' : 'border-gray-200 hover:border-gray-300 bg-white'
      }`}
    >
      {selected && (
        <span className="absolute top-3 right-3 w-5 h-5 bg-[#030213] rounded-full flex items-center justify-center">
          <Check size={12} className="text-white" />
        </span>
      )}
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isAdmin ? 'bg-amber-100' : 'bg-blue-100'}`}>
        {isAdmin
          ? <ShieldCheck size={20} className="text-amber-700" />
          : <Users size={20} className="text-blue-700" />}
      </div>
      <div>
        <p className="text-gray-900 mb-0.5">{isAdmin ? 'Admin / Staff' : 'Customer'}</p>
        <p className="text-xs text-gray-500">
          {isAdmin
            ? 'Manage fleet, process returns, and handle bookings'
            : 'Browse vehicles, book rentals, and manage reservations'}
        </p>
      </div>
    </button>
  );
}

interface Props {
  onAuth: (userId: string, role: UserRole, email: string) => void;
}

export function AuthScreen({ onAuth }: Props) {
  const [mode, setMode] = useState<AuthMode>('landing');
  const [selectedRole, setSelectedRole] = useState<UserRole>('customer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [adminCode, setAdminCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<UserRole | null>(null);
  const [error, setError] = useState('');
  const [signupEmail, setSignupEmail] = useState('');

  const clearError = () => setError('');

  async function handleDemoLogin(role: UserRole) {
    setDemoLoading(role);
    clearError();

    const demoEmail = role === 'admin' ? 'admin@rentalco.com' : 'customer@rentalco.com';
    const demoPassword = role === 'admin' ? 'admin1234' : 'demo1234';

    try {
      // 1. Try backend — provisions a pre-confirmed Supabase account via Admin API
      try {
        const res = await fetch(`${API}/demo-login`, {
          method: 'POST',
          headers: API_HEADERS,
          body: JSON.stringify({ role }),
        });
        if (!res.ok) throw new Error(`backend ${res.status}`);
      } catch {
        // Edge function not yet deployed — continue to direct auth attempts
      }

      // 2. Try signing in (works once the demo account exists and is confirmed)
      const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
        email: demoEmail,
        password: demoPassword,
      });

      if (!signInErr && signInData.user) {
        const userRole = signInData.user.user_metadata?.role === 'admin' ? 'admin' : 'customer';
        onAuth(signInData.user.id, userRole, signInData.user.email ?? demoEmail);
        setDemoLoading(null);
        return;
      }

      // 3. Try sign-up (works when Supabase email confirmation is disabled)
      const { data: signUpData } = await supabase.auth.signUp({
        email: demoEmail,
        password: demoPassword,
        options: { data: { role } },
      });

      if (signUpData?.session && signUpData.user) {
        onAuth(signUpData.user.id, role, signUpData.user.email ?? demoEmail);
        setDemoLoading(null);
        return;
      }
    } catch {
      // All Supabase paths failed — fall through to local demo session
    }

    // 4. Guaranteed fallback: local demo session — works regardless of Supabase config.
    // API calls use the anon key (not a user JWT) so all data loads correctly.
    onAuth(`demo-${role}`, role, demoEmail);
    setDemoLoading(null);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    clearError();
    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({ email, password });
      if (authErr) throw authErr;
      if (data.user) {
        const role = data.user.user_metadata?.role === 'admin' ? 'admin' : 'customer';
        onAuth(data.user.id, role, data.user.email ?? email);
      }
    } catch (err: any) {
      setError(err.message ?? 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    clearError();
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (selectedRole === 'admin' && adminCode !== ADMIN_CODE) {
      setError('Invalid admin access code. Contact your shop manager.');
      return;
    }
    setLoading(true);
    try {
      const { data, error: authErr } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { role: selectedRole } },
      });
      if (authErr) throw authErr;
      if (data.user) {
        setSignupEmail(email);
        setMode('verify');
      }
    } catch (err: any) {
      setError(err.message ?? 'Sign-up failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex flex-col">
      {/* Header */}
      <header className="bg-[#030213] h-14 flex items-center px-6">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-white/10 rounded-lg flex items-center justify-center">
            <Bike size={16} className="text-white" />
          </div>
          <span className="text-sm text-white/90">RentalCo</span>
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">

          {/* Landing */}
          {mode === 'landing' && (
            <div className="bg-white rounded-3xl border shadow-sm p-8 flex flex-col gap-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-[#030213] rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <Bike size={28} className="text-white" />
                </div>
                <h1 className="text-gray-900 mb-2">Welcome to RentalCo</h1>
                <p className="text-sm text-gray-500">Your end-to-end vehicle rental platform. Sign in to continue.</p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => setMode('login')}
                  className="w-full py-3 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 transition-colors"
                >
                  Sign In
                </button>
                <button
                  onClick={() => setMode('signup')}
                  className="w-full py-3 border border-gray-200 text-gray-700 rounded-xl text-sm hover:bg-gray-50 transition-colors"
                >
                  Create Account
                </button>
              </div>

              <div className="border-t pt-4">
                <p className="text-xs text-gray-400 text-center mb-3">Quick demo access</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleDemoLogin('customer')}
                    disabled={demoLoading !== null}
                    className="py-2.5 border border-blue-200 bg-blue-50 text-blue-700 rounded-xl text-xs hover:bg-blue-100 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {demoLoading === 'customer' ? <Loader2 size={12} className="animate-spin" /> : <Users size={12} />}
                    Customer Demo
                  </button>
                  <button
                    onClick={() => handleDemoLogin('admin')}
                    disabled={demoLoading !== null}
                    className="py-2.5 border border-amber-200 bg-amber-50 text-amber-700 rounded-xl text-xs hover:bg-amber-100 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {demoLoading === 'admin' ? <Loader2 size={12} className="animate-spin" /> : <ShieldCheck size={12} />}
                    Admin Demo
                  </button>
                </div>
                {demoLoading && <p className="text-xs text-gray-400 text-center mt-2 flex items-center justify-center gap-1"><Loader2 size={11} className="animate-spin" /> Setting up demo…</p>}
                {error && <p className="text-xs text-red-600 text-center mt-2">{error}</p>}
              </div>
            </div>
          )}

          {/* Login */}
          {mode === 'login' && (
            <div className="bg-white rounded-3xl border shadow-sm p-8">
              <button onClick={() => { setMode('landing'); clearError(); }} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mb-6">
                <ArrowLeft size={13} /> Back
              </button>
              <h2 className="text-gray-900 mb-1">Sign In</h2>
              <p className="text-sm text-gray-500 mb-6">Welcome back. Enter your credentials to continue.</p>

              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 mb-4 text-sm">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" /> {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <div>
                  <label className="text-xs text-gray-500 mb-1.5 block">Email Address</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => { setEmail(e.target.value); clearError(); }}
                      placeholder="you@example.com"
                      className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-gray-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-gray-500 mb-1.5 block">Password</label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={e => { setPassword(e.target.value); clearError(); }}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-gray-400"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {loading ? <><Loader2 size={15} className="animate-spin" /> Signing in…</> : 'Sign In'}
                </button>
              </form>

              <p className="text-xs text-center text-gray-400 mt-5">
                No account yet?{' '}
                <button onClick={() => { setMode('signup'); clearError(); setPassword(''); }} className="text-[#030213] underline">Create one</button>
              </p>
            </div>
          )}

          {/* Sign Up */}
          {mode === 'signup' && (
            <div className="bg-white rounded-3xl border shadow-sm p-8">
              <button onClick={() => { setMode('landing'); clearError(); }} className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 mb-6">
                <ArrowLeft size={13} /> Back
              </button>
              <h2 className="text-gray-900 mb-1">Create Account</h2>
              <p className="text-sm text-gray-500 mb-6">Choose your role and set up your account.</p>

              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 mb-4 text-sm">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" /> {error}
                </div>
              )}

              <form onSubmit={handleSignup} className="flex flex-col gap-4">
                {/* Role selection */}
                <div>
                  <label className="text-xs text-gray-500 mb-2 block">I am a…</label>
                  <div className="grid grid-cols-2 gap-3">
                    <RoleCard role="customer" selected={selectedRole === 'customer'} onSelect={() => { setSelectedRole('customer'); clearError(); setAdminCode(''); }} />
                    <RoleCard role="admin" selected={selectedRole === 'admin'} onSelect={() => { setSelectedRole('admin'); clearError(); }} />
                  </div>
                </div>

                {/* Admin code */}
                {selectedRole === 'admin' && (
                  <div>
                    <label className="text-xs text-gray-500 mb-1.5 block">Admin Access Code</label>
                    <div className="relative">
                      <ShieldCheck size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={adminCode}
                        onChange={e => { setAdminCode(e.target.value.toUpperCase()); clearError(); }}
                        placeholder="Enter code from shop manager"
                        className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm font-mono focus:outline-none focus:border-gray-400"
                      />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">Demo code: <span className="font-mono text-gray-600">ADMIN2026</span></p>
                  </div>
                )}

                <div>
                  <label className="text-xs text-gray-500 mb-1.5 block">Email Address</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => { setEmail(e.target.value); clearError(); }}
                      placeholder="you@example.com"
                      className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-gray-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-500 mb-1.5 block">Password</label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={e => { setPassword(e.target.value); clearError(); }}
                      placeholder="At least 6 characters"
                      className="w-full pl-9 pr-10 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-gray-400"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {password.length > 0 && (
                    <div className="flex gap-1 mt-2">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className={`h-1 flex-1 rounded-full ${password.length >= (i + 1) * 3 ? (password.length >= 10 ? 'bg-emerald-400' : 'bg-amber-400') : 'bg-gray-200'}`} />
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  {loading
                    ? <><Loader2 size={15} className="animate-spin" /> Creating account…</>
                    : `Create ${selectedRole === 'admin' ? 'Admin' : 'Customer'} Account`}
                </button>
              </form>

              <p className="text-xs text-center text-gray-400 mt-5">
                Already have an account?{' '}
                <button onClick={() => { setMode('login'); clearError(); setPassword(''); }} className="text-[#030213] underline">Sign in</button>
              </p>
            </div>
          )}

          {/* Email Verification */}
          {mode === 'verify' && (
            <div className="bg-white rounded-3xl border shadow-sm p-8 text-center flex flex-col items-center gap-5">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
                <Mail size={28} className="text-emerald-600" />
              </div>
              <div>
                <h2 className="text-gray-900 mb-2">Check your email</h2>
                <p className="text-sm text-gray-500">
                  We sent a confirmation link to{' '}
                  <span className="text-gray-900">{signupEmail}</span>.
                  Click the link to activate your account.
                </p>
              </div>
              <div className="w-full bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-700">
                <AlertCircle size={13} className="inline mr-1" />
                If email confirmation is disabled in your Supabase project, you can sign in immediately.
              </div>
              <button
                onClick={() => { setMode('login'); setEmail(signupEmail); setPassword(''); clearError(); }}
                className="w-full py-3 bg-[#030213] text-white rounded-xl text-sm hover:bg-gray-800 transition-colors"
              >
                Go to Sign In
              </button>
            </div>
          )}

        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-4 text-xs text-gray-400">
        RentalCo · Powered by Supabase Auth
      </div>
    </div>
  );
}
