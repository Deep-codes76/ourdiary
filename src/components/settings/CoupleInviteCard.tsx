'use client';

import React, { useState } from 'react';
import { Key, Copy, RefreshCw, UserMinus } from 'lucide-react';
import { useDiary } from '@/store/DiaryContext';

/**
 * The couple's invite code, with the owner's controls to retire it or remove
 * the partner. Lives in Settings › Our space; it used to sit at the bottom of
 * the dashboard. Only shown for a real (signed-in) space.
 */
export function CoupleInviteCard() {
  const { data, partnerProfile, isLiveUser, regenerateCoupleCode, removePartner, isCoupleCreator, showToast } =
    useDiary();
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  if (!isLiveUser) return null;

  const handleCopyCode = () => {
    if (data.couple.inviteCode) {
      navigator.clipboard.writeText(data.couple.inviteCode);
      showToast('Invite code copied! 📋', 'success');
    }
  };

  const handleConfirmRegenerate = async () => {
    setIsRegenerating(true);
    try {
      await regenerateCoupleCode();
      setShowRegenModal(false);
    } catch (err: any) {
      // Say what the server actually refused. The old code swallowed this
      // and claimed success, which is how a code could appear on screen
      // that the database had never stored.
      showToast(err?.message || 'Failed to regenerate code', 'warn');
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleConfirmRemovePartner = async () => {
    setIsRemoving(true);
    try {
      await removePartner(true);
      setShowRemoveModal(false);
    } catch (err: any) {
      showToast(err?.message || 'Could not remove your partner', 'warn');
    } finally {
      setIsRemoving(false);
    }
  };

  return (
    <>
      <section className="p-5 sm:p-6 rounded-[1.5rem] bg-surface border border-line flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-purple-50 text-primary flex items-center justify-center flex-shrink-0">
            <Key className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-ink">Your invite code</span>
              <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-semibold">
                Active
              </span>
            </div>
            <p className="text-xs text-ink-muted mt-0.5 max-w-xl">
              Share it with your partner so they can join. If someone else saw it, make a new one and the old code
              stops working.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <div className="flex items-center bg-slate-50 pl-4 pr-1.5 py-1.5 rounded-full border border-line flex-1 md:flex-none justify-between md:justify-start">
            <span className="font-mono font-semibold text-primary text-sm tracking-widest mr-3">
              {data.couple.inviteCode || 'N/A'}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              title="Copy invite code"
              aria-label="Copy invite code"
              className="p-1.5 hover:bg-purple-100 rounded-full text-ink-muted hover:text-ink transition-colors"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>

          {/* Owner-only. The database enforces this too — a partner
              calling the RPC directly is refused — so hiding it here is
              about not offering an action that would fail. */}
          {isCoupleCreator && (
            <>
              <button
                type="button"
                onClick={() => setShowRegenModal(true)}
                className="px-4 py-2 rounded-full bg-surface border border-line text-ink hover:bg-slate-50 text-xs font-semibold transition-colors flex items-center gap-1.5 flex-shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-primary" />
                <span>New code</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRemoveModal(true)}
                className="px-4 py-2 rounded-full bg-surface border border-line text-ink hover:bg-slate-50 text-xs font-semibold transition-colors flex items-center gap-1.5 flex-shrink-0"
              >
                <UserMinus className="w-3.5 h-3.5 text-primary" />
                <span>Remove partner</span>
              </button>
            </>
          )}
        </div>
      </section>

      {/* Make a new invite code */}
      {showRegenModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface rounded-[1.5rem] p-6 max-w-md w-full shadow-2xl border border-line space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-ink">Make a new invite code?</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Your current code (<strong className="font-mono text-rose-600">{data.couple.inviteCode}</strong>) stops
                working for good, and you get a new one to share.
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowRegenModal(false)}
                className="flex-1 py-2.5 rounded-full border border-line text-ink text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRegenerate}
                disabled={isRegenerating}
                className="flex-1 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold shadow-cta transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isRegenerating ? 'Making a new code…' : 'Make a new code'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove partner confirmation */}
      {showRemoveModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface rounded-[1.5rem] p-6 max-w-md w-full shadow-2xl border border-line space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <UserMinus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-ink">Remove {partnerProfile.name} from this space?</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                They lose access immediately, and a fresh invite code is issued so the old one can&apos;t be used to
                come straight back. Everything they added — memories, notes, gifts — stays here.
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowRemoveModal(false)}
                className="flex-1 py-2.5 rounded-full border border-line text-ink text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRemovePartner}
                disabled={isRemoving}
                className="flex-1 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold shadow-cta transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isRemoving ? 'Removing…' : 'Remove and reissue code'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
