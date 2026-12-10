'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDiary } from '@/store/DiaryContext';
import {
  SlidersHorizontal,
  Heart,
  Sparkles,
  Download,
  Upload,
  RotateCcw,
  ShieldAlert,
  Save,
  Bell,
  Smartphone,
  Send,
  LogOut,
  ShieldCheck,
  User,
  Palette as PaletteIcon,
  Users,
  Mountain,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';
import {
  getNotificationPermission,
  requestPushPermission,
  sendPushNotification,
} from '@/lib/notifications';
// Falls back to a plain upload when the deployment has no master key.
import { packEncryptedUrl, uploadEncryptedImage } from '@/lib/cloudinary/upload';
import { SecureImage } from '@/components/ui/SecureImage';
import { getAppearance, setAppearance, type Appearance } from '@/lib/appearance';
import { getPalette, setPalette, PALETTES, type Palette } from '@/lib/palette';
import { ThemeSelector } from '@/components/themes/ThemeSelector';
import {
  MOTION_OPTIONS,
  getMotionPreference,
  setMotionPreference,
  type MotionPreference,
} from '@/lib/motion';
import type { ThemeId } from '@/lib/themes';
import { CoupleInviteCard } from '@/components/settings/CoupleInviteCard';

// Settings, in five tabs. The open tab lives in the address (?tab=space), so
// any link can open the right one and Back returns to the tab you were on.
const TABS = [
  { id: 'you', label: 'You', icon: User },
  { id: 'space', label: 'Our space', icon: Heart },
  { id: 'look', label: 'Look & feel', icon: PaletteIcon },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'privacy', label: 'Privacy & backup', icon: ShieldCheck },
] as const;

type TabId = (typeof TABS)[number]['id'];

function isTabId(value: string | null): value is TabId {
  return TABS.some((t) => t.id === value);
}

export default function SettingsPage() {
  // Reading the address waits under Next's prerender, so it needs a boundary.
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto h-40 rounded-3xl bg-surface/60 animate-pulse" aria-busy="true" />}>
      <SettingsContent />
    </Suspense>
  );
}

function SettingsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const requestedTab = searchParams.get('tab');
  const tab: TabId = isTabId(requestedTab) ? requestedTab : 'you';
  const selectTab = (id: TabId) =>
    router.replace(id === 'you' ? '/settings' : `/settings?tab=${id}`, { scroll: false });

  const {
    data,
    activeProfile,
    updateCouple,
    updateProfile,
    canSwitchProfile,
    resetAllData,
    exportJSON,
    importJSON,
    showToast,
    isLiveUser,
    logout,
  } = useDiary();

  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');
  const [appearance, setAppearanceState] = useState<Appearance>('light');
  const [motion, setMotionState] = useState<MotionPreference>('system');
  const [palette, setPaletteState] = useState<Palette>('rose');

  useEffect(() => {
    setPushPermission(getNotificationPermission());
    setAppearanceState(getAppearance());
    setMotionState(getMotionPreference());
    setPaletteState(getPalette());
  }, []);

  const handleEnablePush = async () => {
    const granted = await requestPushPermission();
    setPushPermission(getNotificationPermission());
    if (granted) {
      showToast('Alerts are on! 🔔💕', 'success');
    } else {
      showToast('Notification permission was not granted.', 'warn');
    }
  };

  const handleTestPush = async () => {
    const sent = await sendPushNotification('OurDiary 💕 Romantic Alert', {
      body: 'Your push notification is active! When your partner sends a love ping or hug, you’ll be notified.',
      url: '/dashboard',
    });
    if (sent) {
      showToast('Dispatched test notification! 🔔', 'heart');
    } else {
      showToast('Please enable notifications first!', 'warn');
    }
  };

  // Couple Settings
  const [coupleName, setCoupleName] = useState(data.couple.name);
  const [startDate, setStartDate] = useState(data.couple.startDate);
  const [anniversaryDate, setAnniversaryDate] = useState(data.couple.anniversaryDate);
  const [theme, setTheme] = useState<ThemeId>(data.couple.theme);
  const [animationsEnabled, setAnimationsEnabled] = useState(data.couple.animationsEnabled);
  const [notificationPreviews, setNotificationPreviews] = useState(
    data.couple.notificationPreviews === true
  );

  // Whose profile is whose. On a signed-in account you edit only your own;
  // your partner's card is shown as they set it. In demo mode one device
  // plays both, so both stay editable.
  const mySlot = data.activeProfileId;
  const canEditUser1 = canSwitchProfile || mySlot === 'user_1';
  const canEditUser2 = canSwitchProfile || mySlot === 'user_2';

  // Profile 1 Settings
  const [user1Name, setUser1Name] = useState(data.couple.user1.name);
  const [user1Nickname, setUser1Nickname] = useState(data.couple.user1.nickname || '');
  const [user1Avatar, setUser1Avatar] = useState(data.couple.user1.avatar);
  const [user1Bio, setUser1Bio] = useState(data.couple.user1.bio || '');

  // Profile 2 Settings
  const [user2Name, setUser2Name] = useState(data.couple.user2.name);
  const [user2Nickname, setUser2Nickname] = useState(data.couple.user2.nickname || '');
  const [user2Avatar, setUser2Avatar] = useState(data.couple.user2.avatar);
  const [user2Bio, setUser2Bio] = useState(data.couple.user2.bio || '');

  // Couple photo
  const [couplePhoto, setCouplePhoto] = useState(data.couple.photoUrl || '');
  const [uploadingCouplePhoto, setUploadingCouplePhoto] = useState(false);
  const [uploadingUser1Photo, setUploadingUser1Photo] = useState(false);
  const [uploadingUser2Photo, setUploadingUser2Photo] = useState(false);

  const handleUploadCouplePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingCouplePhoto(true);
    try {
      const { secureUrl, iv } = await uploadEncryptedImage(file, data.couple.id);
      const stored = packEncryptedUrl(secureUrl, iv);
      setCouplePhoto(stored);
      updateCouple({ photoUrl: stored });
      showToast('Couple photo updated! 💕', 'heart');
    } catch (err: any) {
      showToast(err?.message || 'Could not upload that photo. Please try again.', 'warn');
    } finally {
      setUploadingCouplePhoto(false);
    }
  };

  const handleUploadProfilePhoto = async (
    profileId: 'user_1' | 'user_2',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const setUploading = profileId === 'user_1' ? setUploadingUser1Photo : setUploadingUser2Photo;
    const setAvatarState = profileId === 'user_1' ? setUser1Avatar : setUser2Avatar;
    setUploading(true);
    try {
      const { secureUrl, iv } = await uploadEncryptedImage(file, data.couple.id);
      const stored = packEncryptedUrl(secureUrl, iv);
      setAvatarState(stored);
      updateProfile(profileId, { avatar: stored });
      showToast('Photo updated! 💕', 'heart');
    } catch (err: any) {
      showToast(err?.message || 'Could not upload that photo. Please try again.', 'warn');
    } finally {
      setUploading(false);
    }
  };

  // Saved on the spot rather than behind a Save button: it decides what the
  // NEXT message is allowed to carry, so a pending change would be misleading.
  const handleToggleNotificationPreviews = () => {
    const next = !notificationPreviews;
    setNotificationPreviews(next);
    updateCouple({ notificationPreviews: next });
  };

  // Reset modal state
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Save the couple's name and dates (Our space).
  const handleSaveCouple = (e: React.FormEvent) => {
    e.preventDefault();
    updateCouple({
      name: coupleName.trim(),
      startDate,
      anniversaryDate,
    });
  };

  // Save the couple's theme and animations (Look & feel). Stored on the
  // couple row, so both partners see the same world.
  const handleSaveLook = (e: React.FormEvent) => {
    e.preventDefault();
    updateCouple({ theme, animationsEnabled });
  };

  // Save profile 1
  const handleSaveUser1 = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile('user_1', {
      name: user1Name.trim(),
      nickname: user1Nickname.trim() || undefined,
      avatar: user1Avatar.trim(),
      bio: user1Bio.trim() || undefined,
    });
  };

  // Save profile 2
  const handleSaveUser2 = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile('user_2', {
      name: user2Name.trim(),
      nickname: user2Nickname.trim() || undefined,
      avatar: user2Avatar.trim(),
      bio: user2Bio.trim() || undefined,
    });
  };

  // Export JSON file download
  const handleExport = () => {
    const jsonStr = exportJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `OurDiary_${coupleName.replace(/\s+/g, '_')}_backup.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Your copy is downloading 📦', 'success');
  };

  // Import JSON file upload
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        importJSON(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmReset = () => {
    resetAllData();
    setShowResetConfirm(false);
  };

  return (
    <>
      <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
        {/* Header */}
        <div className="flex items-center gap-3 p-6 rounded-3xl bg-white border border-line shadow-xs">
          <div className="p-2 rounded-2xl bg-slate-100 text-slate-700">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Settings</h1>
            <p className="text-xs text-slate-500">
              Your profile, your space together, how the app looks, and your alerts
            </p>
          </div>
        </div>

        {/* Tabs. Scrolls sideways on a narrow phone rather than wrapping. */}
        <div
          role="tablist"
          aria-label="Settings sections"
          className="flex gap-1 p-1 rounded-full bg-surface border border-line shadow-xs overflow-x-auto"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`settings-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`settings-panel-${id}`}
              onClick={() => selectTab(id)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                tab === id ? 'bg-primary text-on-primary shadow-cta' : 'text-ink-muted hover:text-ink hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id={`settings-panel-${tab}`}
          aria-labelledby={`settings-tab-${tab}`}
          className="space-y-8"
        >
        {tab === 'you' && (
          <>
        {/* Your account */}
        <div className="rounded-3xl bg-white border border-line p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-lg text-slate-900">Your account</h2>
                <p className="text-xs text-slate-500">
                  Signed in to <strong className="font-semibold text-slate-700">{data.couple.name}</strong>
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider self-start sm:self-auto ${
                isLiveUser ? 'bg-purple-100 text-purple-800' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isLiveUser ? 'Private space 🔒' : 'Demo 🧪'}
            </span>
          </div>

          <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">
              {isLiveUser
                ? 'Your diary is saved privately online, so you both always see the same thing.'
                : 'You’re trying the demo. Sign in with your email to share a real diary with your partner.'}
            </p>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => logout(true)}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm flex items-center gap-2 transition-all cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Log out</span>
              </button>

              {!isLiveUser && (
                <Link
                  href="/login"
                  className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                  <span>Sign in</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Profiles Customization (2 cols) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* User 1 Profile Form */}
          <div className="rounded-3xl bg-white border border-line p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <SecureImage
                src={user1Avatar}
                alt={user1Name}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-secondary"
              />
              <div>
                <h3 className="font-extrabold text-base text-slate-900">{data.couple.user1.name} {mySlot === 'user_1' ? '(You)' : '(Partner)'}</h3>
                {canSwitchProfile && <span className="text-xs text-slate-400">Sample: Alex</span>}
              </div>
            </div>

            <form onSubmit={handleSaveUser1}>
              {/* disabled on the partner's card: native, so every input, the
                  photo upload and the save button go read-only together. */}
              <fieldset disabled={!canEditUser1} className="space-y-3 min-w-0 disabled:opacity-60">
              {!canEditUser1 && (
                <p className="text-xs text-ink-muted">Only {data.couple.user1.name} can change this. It's how they chose to appear.</p>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={user1Name}
                  onChange={(e) => setUser1Name(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nickname</label>
                <input
                  type="text"
                  value={user1Nickname}
                  onChange={(e) => setUser1Nickname(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo</label>
                {isLiveUser && activeProfile.id !== 'user_1' ? (
                  <p className="text-[11px] text-slate-400 mb-1.5">
                    Only {data.couple.user1.name} can upload their own photo.
                  </p>
                ) : (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 mb-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingUser1Photo ? 'Uploading…' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingUser1Photo}
                      onChange={(e) => handleUploadProfilePhoto('user_1', e)}
                    />
                  </label>
                )}
                <input
                  type="url"
                  required
                  value={user1Avatar}
                  onChange={(e) => setUser1Avatar(e.target.value)}
                  placeholder="Or paste an image URL"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">A line about you</label>
                <input
                  type="text"
                  value={user1Bio}
                  onChange={(e) => setUser1Bio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-xs bg-primary hover:bg-primary-hover text-on-primary shadow-cta rounded-full"
                >
                  Save profile
                </button>
              </div>
              </fieldset>
            </form>
          </div>

          {/* User 2 Profile Form */}
          <div className="rounded-3xl bg-white border border-line p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <SecureImage
                src={user2Avatar}
                alt={user2Name}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-secondary"
              />
              <div>
                <h3 className="font-extrabold text-base text-slate-900">{data.couple.user2.name} {mySlot === 'user_2' ? '(You)' : '(Partner)'}</h3>
                {canSwitchProfile && <span className="text-xs text-slate-400">Sample: Maya</span>}
              </div>
            </div>

            <form onSubmit={handleSaveUser2}>
              {/* disabled on the partner's card: native, so every input, the
                  photo upload and the save button go read-only together. */}
              <fieldset disabled={!canEditUser2} className="space-y-3 min-w-0 disabled:opacity-60">
              {!canEditUser2 && (
                <p className="text-xs text-ink-muted">Only {data.couple.user2.name} can change this. It's how they chose to appear.</p>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={user2Name}
                  onChange={(e) => setUser2Name(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Nickname</label>
                <input
                  type="text"
                  value={user2Nickname}
                  onChange={(e) => setUser2Nickname(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Photo</label>
                {isLiveUser && activeProfile.id !== 'user_2' ? (
                  <p className="text-[11px] text-slate-400 mb-1.5">
                    Only {data.couple.user2.name} can upload their own photo.
                  </p>
                ) : (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 mb-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingUser2Photo ? 'Uploading…' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingUser2Photo}
                      onChange={(e) => handleUploadProfilePhoto('user_2', e)}
                    />
                  </label>
                )}
                <input
                  type="url"
                  required
                  value={user2Avatar}
                  onChange={(e) => setUser2Avatar(e.target.value)}
                  placeholder="Or paste an image URL"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">A line about you</label>
                <input
                  type="text"
                  value={user2Bio}
                  onChange={(e) => setUser2Bio(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-focus"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 font-bold text-xs bg-primary hover:bg-primary-hover text-on-primary shadow-cta rounded-full"
                >
                  Save profile
                </button>
              </div>
              </fieldset>
            </form>
          </div>
        </div>

          </>
        )}

        {tab === 'space' && (
          <>
        {/* The two of you: name and dates */}
        <div className="rounded-3xl bg-white border border-line p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
            <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
            <h2 className="font-extrabold text-lg text-slate-900">The two of you</h2>
          </div>

          <form onSubmit={handleSaveCouple} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Couple name
                </label>
                <input
                  type="text"
                  required
                  value={coupleName}
                  onChange={(e) => setCoupleName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Together since
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-focus"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Anniversary
                </label>
                <input
                  type="date"
                  required
                  value={anniversaryDate}
                  onChange={(e) => setAnniversaryDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-focus"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs shadow-cta transition-colors flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </form>
        </div>

        {/* Couple Photo */}
        <div className="rounded-3xl bg-white border border-line p-6 shadow-sm">
          <h3 className="font-extrabold text-base text-slate-900 mb-1">Couple Photo</h3>
          <p className="text-xs text-slate-500 mb-4">
            A photo of both of you together — shown in the top-left of the navbar.
          </p>
          <div className="flex items-center gap-4">
            {couplePhoto ? (
              <SecureImage
                src={couplePhoto}
                alt="Couple"
                className="w-16 h-16 rounded-2xl object-cover ring-2 ring-secondary shadow-xs"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                <Heart className="w-6 h-6" />
              </div>
            )}
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 shadow-sm cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingCouplePhoto ? 'Uploading…' : couplePhoto ? 'Change Photo' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingCouplePhoto}
                onChange={handleUploadCouplePhoto}
              />
            </label>
          </div>
        </div>

        {/* Invite code — signed-in spaces only; moved here from the dashboard */}
        <CoupleInviteCard />

        {/* Us and Our World moved here from the main menu. Their pages stay
            where they were, so links from the little world still work. */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/us"
            className="p-5 rounded-3xl bg-white border border-line shadow-sm hover:border-purple-300 transition-colors group flex items-center gap-4"
          >
            <span className="w-11 h-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center flex-shrink-0">
              <Users className="w-5 h-5" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-sm text-ink">Us</span>
              <span className="block text-xs text-ink-muted mt-0.5">Your avatars, and how you both appear in your little world</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors" />
          </Link>
          <Link
            href="/world"
            className="p-5 rounded-3xl bg-white border border-line shadow-sm hover:border-purple-300 transition-colors group flex items-center gap-4"
          >
            <span className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <Mountain className="w-5 h-5" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-sm text-ink">Our World</span>
              <span className="block text-xs text-ink-muted mt-0.5">Every place in your little world, and what each one holds</span>
            </span>
            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors" />
          </Link>
        </div>
          </>
        )}

        {tab === 'look' && (
          <>
        {/* Couple theme — the environment, palette and typography. Stored on
            the couple row, so both partners see the same world. */}
        <div className="rounded-3xl bg-white border border-line p-6 sm:p-8 shadow-sm">
          <form onSubmit={handleSaveLook} className="space-y-5">
            <ThemeSelector value={theme} onChange={setTheme} />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={animationsEnabled}
                  onChange={(e) => setAnimationsEnabled(e.target.checked)}
                  className="w-4 h-4 rounded text-purple-600 focus:ring-focus"
                />
                <span className="text-xs font-semibold text-slate-700">Train and card animations</span>
              </label>

              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs shadow-cta transition-colors flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save theme</span>
              </button>
            </div>
          </form>
        </div>

        {/* Palette — per-device preference, applied instantly */}
        <div className="rounded-3xl bg-white border border-line p-6 shadow-sm">
          <h3 className="font-extrabold text-base text-slate-900 mb-1">Palette</h3>
          <p className="text-xs text-slate-500 mb-4">
            The colours and lettering the whole app wears. Saved on this device only.
          </p>
          <div role="radiogroup" aria-label="Palette" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PALETTES.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={palette === option.id}
                onClick={() => {
                  setPalette(option.id);
                  setPaletteState(option.id);
                }}
                className={`p-3 rounded-2xl border text-left transition-colors ${
                  palette === option.id
                    ? 'border-primary ring-2 ring-primary/30 bg-purple-50'
                    : 'border-line hover:border-purple-300 bg-surface'
                }`}
              >
                <div className="flex h-8 rounded-full overflow-hidden mb-2 border border-line">
                  {option.swatch.map((colour) => (
                    <span key={colour} className="flex-1" style={{ backgroundColor: colour }} />
                  ))}
                </div>
                <span className="text-xs font-semibold text-ink">{option.name}</span>
                <p className="text-[11px] text-ink-muted mt-0.5">{option.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Appearance — per-device preference, applied instantly */}
        <div className="rounded-3xl bg-white border border-line p-6 shadow-sm">
          <h3 className="font-extrabold text-base text-slate-900 mb-1">Appearance</h3>
          <p className="text-xs text-slate-500 mb-4">
            Choose light or dark, or follow this device’s setting. Saved on this device only.
          </p>
          <div role="radiogroup" aria-label="Appearance" className="inline-flex p-1 rounded-full bg-slate-100 border border-line">
            {(['light', 'dark', 'system'] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={appearance === option}
                onClick={() => {
                  setAppearance(option);
                  setAppearanceState(option);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors ${
                  appearance === option ? 'bg-primary text-on-primary shadow-cta' : 'text-slate-600 hover:text-ink'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {/* Background motion — per-device, applied instantly */}
        <div className="rounded-3xl bg-white border border-line p-6 shadow-sm">
          <h3 className="font-extrabold text-base text-slate-900 mb-1">Background motion</h3>
          <p className="text-xs text-slate-500 mb-4">
            Whether the scenery moves — the grass, the water, the lanterns, and the
            little world on Today. Saved on this device only.
          </p>
          <div role="radiogroup" aria-label="Background motion" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {MOTION_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={motion === option.id}
                onClick={() => {
                  setMotionPreference(option.id);
                  setMotionState(option.id);
                }}
                className={`p-3 rounded-2xl border text-left transition-colors ${
                  motion === option.id
                    ? 'border-primary ring-2 ring-primary/30 bg-purple-50'
                    : 'border-line hover:border-purple-300 bg-surface'
                }`}
              >
                <span className="block text-xs font-semibold text-ink">{option.name}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-ink-muted">
                  {option.description}
                </span>
              </button>
            ))}
          </div>
        </div>

          </>
        )}

        {tab === 'notifications' && (
          <>
        {/* Phone alerts, and putting the app on your home screen */}
        <div className="rounded-3xl bg-white border border-line p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-lg text-slate-900">Phone alerts</h2>
                <p className="text-xs text-slate-500">
                  Get an alert when your partner sends a love ping or a hug, or answers today’s question
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                  pushPermission === 'granted'
                    ? 'bg-emerald-100 text-emerald-800'
                    : pushPermission === 'denied'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {pushPermission === 'granted'
                  ? 'On 🔔'
                  : pushPermission === 'denied'
                  ? 'Blocked by your browser 🚫'
                  : 'Off'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-100 space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-purple-600" />
                <h4 className="font-bold text-sm text-purple-950">Alerts on this device</h4>
              </div>
              <p className="text-xs text-purple-800/80 leading-relaxed">
                Your browser will ask whether OurDiary may send you alerts. Say yes, and you’ll hear from your partner even when the app is closed.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {pushPermission !== 'granted' ? (
                  <button
                    type="button"
                    onClick={handleEnablePush}
                    className="px-4 py-2 font-bold text-xs flex items-center gap-1.5 bg-primary hover:bg-primary-hover text-on-primary shadow-cta rounded-full"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Turn on alerts</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleTestPush}
                    className="px-4 py-2 rounded-xl bg-white border border-purple-200 text-purple-700 font-bold text-xs hover:bg-purple-100 shadow-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send a test alert</span>
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-amber-600" />
                <h4 className="font-bold text-sm text-amber-950">Put OurDiary on your phone</h4>
              </div>
              <p className="text-xs text-amber-800/80 leading-relaxed">
                Add OurDiary to your home screen and it opens full-screen, like any other app.
              </p>
              <div className="text-[11px] text-amber-900 bg-white/70 p-2.5 rounded-xl border border-amber-200/60 leading-relaxed">
                📱 <strong>iOS (Safari):</strong> Tap <em>Share</em> &rarr; <em>Add to Home Screen</em><br />
                🤖 <strong>Android (Chrome):</strong> Tap <em>Menu (⋮)</em> &rarr; <em>Install App / Add to Home Screen</em>
              </div>
            </div>
          </div>
        </div>

        {/* Notification previews — what a lock-screen alert is allowed to say */}
        <div className="rounded-3xl bg-white border border-line p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="notification-previews-title" className="font-extrabold text-lg text-slate-900">
                Message previews in alerts
              </h2>
              <p className="text-xs text-slate-500">
                How much a notification may show before you unlock your phone
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-xl space-y-1">
              <p className="text-xs text-slate-600 leading-relaxed">
                Off, every alert reads “You have a new message”. On, the sending device writes a
                short snippet as it sends, so the notification can show the first line — handy, and
                readable by anyone glancing at your screen.
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Changing this never alters messages already sent.{' '}
                <Link href="/privacy" className="font-semibold text-primary hover:underline">
                  How we handle your data
                </Link>
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={notificationPreviews}
              aria-labelledby="notification-previews-title"
              onClick={handleToggleNotificationPreviews}
              className={`shrink-0 inline-flex items-center gap-3 px-4 py-2.5 rounded-full border transition-colors cursor-pointer ${
                notificationPreviews
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <span
                aria-hidden="true"
                className={`relative inline-block w-10 h-5 rounded-full transition-colors ${
                  notificationPreviews ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-all ${
                    notificationPreviews ? 'left-5.5' : 'left-0.5'
                  }`}
                />
              </span>
              <span className="text-xs font-bold">
                {notificationPreviews ? 'Previews on' : 'Previews off'}
              </span>
            </button>
          </div>
        </div>

        <Link
          href="/notifications"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-hover"
        >
          <span>See everything you&apos;ve been sent</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
          </>
        )}

        {tab === 'privacy' && (
          <>
        <Link
          href="/privacy"
          className="p-5 rounded-3xl bg-white border border-line shadow-sm hover:border-purple-300 transition-colors group flex items-center gap-4"
        >
          <span className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold text-sm text-ink">How we keep your diary private</span>
            <span className="block text-xs text-ink-muted mt-0.5">What is stored, who can see it, and what stays on your phone</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-primary transition-colors" />
        </Link>

        {/* Backup: download a copy, restore one, and (demo only) start over */}
        <div className="rounded-3xl bg-white border border-line p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
            <Download className="w-5 h-5 text-indigo-500" />
            <h2 className="font-extrabold text-lg text-slate-900">Backup</h2>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {isLiveUser
              ? 'Your diary is saved privately online, so you both always see the same copy. You can also download a copy to keep, or restore one you saved before.'
              : 'This demo keeps everything in this browser only. You can download a copy, or restore one you saved before.'}
          </p>

          <div className={`grid grid-cols-1 gap-4 ${isLiveUser ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            {/* Export */}
            <button
              onClick={handleExport}
              className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100 hover:bg-indigo-100/80 transition-all text-left flex flex-col justify-between"
            >
              <div>
                <Download className="w-5 h-5 text-indigo-600 mb-2" />
                <h4 className="font-bold text-sm text-indigo-950">Download a copy</h4>
                <p className="text-[11px] text-indigo-700 mt-1">
                  Save all memories, letters & settings as a downloadable file.
                </p>
              </div>
              <span className="text-xs font-extrabold text-indigo-600 mt-3 block">Download File ↓</span>
            </button>

            {/* Import */}
            <label className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-100 hover:bg-emerald-100/80 transition-all text-left flex flex-col justify-between cursor-pointer">
              <div>
                <Upload className="w-5 h-5 text-emerald-600 mb-2" />
                <h4 className="font-bold text-sm text-emerald-950">Restore a copy</h4>
                <p className="text-[11px] text-emerald-700 mt-1">
                  Load a copy you downloaded before. We check it before using it.
                </p>
              </div>
              <span className="text-xs font-extrabold text-emerald-600 mt-3 block">Choose File ↑</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>

            {/* Reset — demo only. For a real space it would swap your diary on
                screen for the sample couple's. */}
            {!isLiveUser && (
            <button
              onClick={() => setShowResetConfirm(true)}
              className="p-4 rounded-2xl bg-rose-50/80 border border-rose-100 hover:bg-rose-100/80 transition-all text-left flex flex-col justify-between"
            >
              <div>
                <RotateCcw className="w-5 h-5 text-rose-600 mb-2" />
                <h4 className="font-bold text-sm text-rose-950">Start the demo over</h4>
                <p className="text-[11px] text-rose-700 mt-1">
                  Restore fresh 12 sample memories and initial couple profiles.
                </p>
              </div>
              <span className="text-xs font-extrabold text-rose-600 mt-3 block">Reset to Sample ↻</span>
            </button>
            )}
          </div>
        </div>

          </>
        )}
        </div>

        {/* Reset Confirmation Modal */}
        {!isLiveUser && showResetConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-rose-100 space-y-4 animate-in fade-in zoom-in-95">
              <div className="flex items-center gap-3 text-rose-600">
                <ShieldAlert className="w-6 h-6" />
                <h3 className="font-extrabold text-lg text-slate-900">Start the demo over?</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                This will overwrite any memories or notes you've created and restore the initial sample dataset (Alex & Maya, 12 memories, letters, and bucket list).
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowResetConfirm(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmReset}
                  className="px-5 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 shadow-sm"
                >
                  Yes, Reset Everything
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
