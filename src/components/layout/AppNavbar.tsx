'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useDiary } from '@/store/DiaryContext';
import { SecureImage } from '@/components/ui/SecureImage';
import { PartnerPresenceChip } from '@/components/widgets/PartnerPresence';
import { NotificationBell } from '@/components/widgets/NotificationBell';
import {
  Heart,
  Users,
  ChevronDown,
  UserCheck,
  Settings,
  LogOut,
} from 'lucide-react';

export function AppNavbar() {
  const { data, activeProfile, partnerProfile, switchProfile, canSwitchProfile, logout, isLiveUser } = useDiary();
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const handleLogout = async () => {
    setShowProfileMenu(false);
    await logout();
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-canvas/90 backdrop-blur-md border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            {data.couple.photoUrl ? (
              <SecureImage
                src={data.couple.photoUrl}
                alt={`${data.couple.name} together`}
                title="Your couple photo"
                className="w-10 h-10 rounded-full object-cover shadow-cta ring-2 ring-surface group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-10 h-10 rounded-full flex items-center justify-center shadow-cta group-hover:scale-105 transition-transform bg-hero">
                <Heart className="w-5 h-5 text-primary fill-primary" />
              </div>
            )}
            <div className="hidden sm:block">
              <span className="font-display font-semibold text-xl tracking-tight text-ink">
                OurDiary
              </span>
              <p className="text-[11px] font-medium text-ink-muted -mt-0.5">
                {data.couple.name.endsWith('Space')
                  ? data.couple.name
                  : `${data.couple.name}’s Space`}
              </p>
            </div>
          </Link>
        </div>

        {/* Right Actions & Profile Switcher */}
        <div className="flex items-center gap-3">
          {/* Is the other person here right now? */}
          <PartnerPresenceChip />

          {/* What you missed while you weren't. */}
          <NotificationBell />

          {/* Simulated Profile Switcher */}
          <div className="relative">
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 p-1 sm:pl-1 sm:pr-3 sm:py-1 rounded-full bg-surface border border-line hover:border-secondary transition-colors group"
              aria-label="Profile switcher"
            >
              <div className="relative">
                <SecureImage
                  src={activeProfile.avatar}
                  alt={activeProfile.name}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-secondary"
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-surface rounded-full"></span>
              </div>
              <div className="hidden sm:block text-left">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-slate-800 leading-tight">
                    {activeProfile.name}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-purple-50 text-purple-700 font-semibold">
                    {canSwitchProfile ? 'Demo' : 'You'}
                  </span>
                </div>
                <p className="text-[10px] text-ink-muted">{canSwitchProfile ? 'Switch view' : 'Your account'}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-transform" />
            </button>

            {/* Profile Menu Dropdown */}
            {showProfileMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowProfileMenu(false)}
                />
                <div className="absolute right-0 mt-2 w-72 bg-surface rounded-[1.25rem] shadow-card border border-line p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-2 py-1.5 border-b border-slate-100 mb-2">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Simulated Profile Mode
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Switch between couple viewpoints to write notes, letters, and view private thoughts.
                    </p>
                  </div>

                  {/* Active Profile */}
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-purple-50/70 border border-purple-100/80 mb-2">
                    <SecureImage
                      src={activeProfile.avatar}
                      alt={activeProfile.name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-purple-300"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">{activeProfile.name}</span>
                        <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                      </div>
                      <p className="text-xs text-slate-500 truncate">{activeProfile.bio || 'Currently viewing'}</p>
                    </div>
                  </div>

                  {canSwitchProfile ? (
                    // Demo only: one device stands in for both partners.
                    <button
                      onClick={() => {
                        switchProfile(partnerProfile.id);
                        setShowProfileMenu(false);
                      }}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors text-left group"
                    >
                      <SecureImage
                        src={partnerProfile.avatar}
                        alt={partnerProfile.name}
                        className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200 group-hover:ring-secondary"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-slate-700 group-hover:text-purple-600">
                            Switch to {partnerProfile.name}
                          </span>
                          <Users className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-500" />
                        </div>
                        <p className="text-xs text-slate-400">Demo mode only — see their side</p>
                      </div>
                    </button>
                  ) : (
                    // A signed-in account is one person. Your partner is shown
                    // as your partner, never as a profile you can step into.
                    <div className="w-full flex items-center gap-3 p-2 rounded-xl text-left">
                      <SecureImage
                        src={partnerProfile.avatar}
                        alt={partnerProfile.name}
                        className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-semibold text-slate-700">{partnerProfile.name}</span>
                        <p className="text-xs text-slate-400">Your partner · signs in on their own phone</p>
                      </div>
                    </div>
                  )}

                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between px-1">
                    <Link
                      href="/settings"
                      onClick={() => setShowProfileMenu(false)}
                      className="text-xs text-slate-500 hover:text-purple-600 flex items-center gap-1 font-medium"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      Settings
                    </Link>
                    <div className="flex items-center gap-2">
                      {!isLiveUser && (
                        <Link
                          href="/login"
                          onClick={() => setShowProfileMenu(false)}
                          className="text-xs text-purple-600 hover:text-purple-800 font-semibold"
                        >
                          Sign In →
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="text-xs text-rose-600 hover:text-rose-800 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
