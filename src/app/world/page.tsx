import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { WorldMap } from '@/components/world/WorldMap';

export const metadata: Metadata = {
  title: 'Our little world',
  description: 'Every place in your little world, and what each one holds.',
};

export default function WorldPage() {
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
        <WorldMap />
      </div>
    </>
  );
}
