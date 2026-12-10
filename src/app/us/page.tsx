import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { UsPage } from '@/components/world/UsPage';

export const metadata: Metadata = {
  title: 'Us',
  description: 'The two of you, as you appear in your little world.',
};

export default function Us() {
  return (
    <>
      <div className="animate-in fade-in duration-300 space-y-4">
        {/* This page opens from Settings › Our space. */}
        <Link
          href="/settings?tab=space"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Settings</span>
        </Link>
        <UsPage />
      </div>
    </>
  );
}
