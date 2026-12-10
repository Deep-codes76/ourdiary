'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Heart, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, AlertCircle, CheckCircle2, User } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { fetchMyCouple } from '@/lib/supabase/couple';
import { friendlyAuthError } from '@/lib/friendlyError';
import { useDiary } from '@/store/DiaryContext';

// Shown when someone uses the email form on a copy of the app that has no
// database connected, so it cannot check their account.
const NOT_CONNECTED = 'Email sign-in isn’t switched on here yet.';

export default function LoginPage() {
  const router = useRouter();
  const { switchProfile, showToast, setIsLiveUser, loadExistingCoupleSpace } = useDiary();
  const [isSignUp, setIsSignUp] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const supabase = getSupabaseBrowserClient();
  const isSupabaseLive = !!supabase;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    if (!isSupabaseLive) {
      // An email and password are a request for your own space, which lives in
      // the database. Without one connected, say so and stay here. The demo
      // opens only from the Alex and Maya buttons, never from this form.
      console.warn(
        '[OurDiary] Email sign-in is off: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set. Add them to .env.local and restart the dev server.'
      );
      setErrorMsg(NOT_CONNECTED);
      setLoading(false);
      return;
    }

    try {
      if (isSignUp) {
        // Sign up flow
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              display_name: displayName.trim() || email.split('@')[0],
            },
          },
        });

        if (error) {
          setErrorMsg(friendlyAuthError(error, 'signup'));
          setLoading(false);
        } else if (data.session) {
          setIsLiveUser(true);
          if (typeof window !== 'undefined') {
            localStorage.setItem('ourdiary_is_live_user', 'true');
            localStorage.setItem('ourdiary_current_user_id', data.session.user.id);
          }
          showToast('Account created successfully! Welcome to OurDiary 💕', 'success');
          router.push('/onboarding');
        } else if (data.user) {
          setSuccessMsg(
            'Account created! Please check your inbox at ' +
              email +
              ' and click the confirmation link, then return here to sign in.'
          );
          setLoading(false);
        }
      } else {
        // Sign in flow
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          setErrorMsg(friendlyAuthError(error, 'login'));
          setLoading(false);
        } else if (data.session) {
          setIsLiveUser(true);
          if (typeof window !== 'undefined') {
            localStorage.setItem('ourdiary_is_live_user', 'true');
            localStorage.setItem('ourdiary_current_user_id', data.session.user.id);
          }

          // Restore the existing couple space (never route established users to onboarding)
          let existing = null;
          let lookupFailed = false;
          try {
            existing = await fetchMyCouple(supabase);
          } catch (lookupErr: any) {
            lookupFailed = true;
            console.error('[OurDiary] couple lookup failed on login:', lookupErr?.message);
          }

          if (existing) {
            loadExistingCoupleSpace(data.session.user.id, existing.couple, existing.role);
            showToast(`Welcome back to ${existing.couple.name}! 💕`, 'heart');
            router.push('/dashboard');
          } else {
            if (lookupFailed) {
              showToast("Signed in! We couldn't check for an existing space — create or join one below.", 'warn');
            } else {
              showToast('Signed in! Set up your couple space to get started 💕', 'success');
            }
            router.push('/onboarding');
          }
        }
      }
    } catch (err: any) {
      setErrorMsg(friendlyAuthError(err, 'login'));
      setLoading(false);
    }
  };

  const handleDemoSignIn = (profileId: 'user_1' | 'user_2', name: string) => {
    setIsLiveUser(false);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('ourdiary_is_live_user');
    }
    switchProfile(profileId);
    showToast(`Signed in as ${name} (Demo Profile — Resets on refresh) 💕`, 'success');
    router.push('/dashboard');
  };

  return (
    <div className="min-h-screen bg-canvas bg-glow flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-flex items-center gap-2 mb-4 group">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-md group-hover:scale-105 transition-transform bg-hero">
            <Heart className="w-6 h-6 text-rose-500 fill-rose-500 animate-pulse" />
          </div>
          <span className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-rose-500 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
            OurDiary
          </span>
        </Link>
        <h2 className="text-2xl font-extrabold text-slate-900">
          Welcome to your couple space 💕
        </h2>
        <p className="mt-2 text-xs text-slate-500">
          Private, playful, and built exclusively for exactly two partners
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 shadow-xl rounded-3xl border border-line sm:px-10 space-y-6">
          {/* Status banner: only where real accounts are switched on. */}
          {isSupabaseLive && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200/60 text-emerald-800 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>Private and secure. Only the two of you can see your diary.</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs space-y-1">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <p className="text-[11px] text-rose-600/90 leading-relaxed pl-6">
                {errorMsg === NOT_CONNECTED
                  ? 'Your own space will open here once it is. To look around now, tap “Sign in as Alex” or “Sign in as Maya” below.'
                  : 'If you recently signed up, please check your email inbox to confirm your account first. Or tap “Sign in as Alex” or “Sign in as Maya” below to try the demo.'}
              </p>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Quick Demo Access Buttons */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider text-center">
              Just looking? Try demo space, no account needed
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDemoSignIn('user_1', 'Alex')}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100/80 border border-rose-200 text-rose-700 text-xs font-bold transition-all shadow-xs"
              >
                <UserCheck className="w-3.5 h-3.5" />
                Sign in as Alex
              </button>
              <button
                type="button"
                onClick={() => handleDemoSignIn('user_2', 'Maya')}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-purple-50 hover:bg-purple-100/80 border border-purple-200 text-purple-700 text-xs font-bold transition-all shadow-xs"
              >
                <UserCheck className="w-3.5 h-3.5" />
                Sign in as Maya
              </button>
            </div>
          </div>

          {/* A line either side of the words, on one line. The words used to
              sit on a white patch squeezed against a full-width rule, so they
              wrapped onto two lines inside a box. */}
          <div className="flex items-center gap-3">
            <div className="flex-1 border-t border-slate-200"></div>
            <span className="shrink-0 whitespace-nowrap text-[11px] text-slate-500 font-semibold">
              Sign in with email for your own space
            </span>
            <div className="flex-1 border-t border-slate-200"></div>
          </div>

          {/* Sign In vs Sign Up Mode Tabs */}
          <div className="flex rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setIsSignUp(false);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                !isSignUp
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignUp(true);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                isSignUp
                  ? 'bg-white text-rose-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {isSignUp && (
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Your Name / Nickname
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Sam"
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus focus:outline-hidden"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="•••••••••••• (min 6 characters)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus focus:outline-hidden"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 text-xs font-extrabold transition-opacity disabled:opacity-50 bg-primary hover:bg-primary-hover text-on-primary shadow-cta rounded-full"
            >
              {loading
                ? isSignUp
                  ? 'Creating Account...'
                  : 'Signing In...'
                : isSignUp
                ? 'Create My Account 💕'
                : 'Sign in'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="text-center pt-2 border-t border-slate-100">
            <Link
              href="/onboarding"
              className="text-xs text-rose-600 hover:text-rose-700 font-semibold"
            >
              First time here? Set up couple space or join with invite code →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
