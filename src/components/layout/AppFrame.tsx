'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { AppShell } from './AppShell';

// Pages that draw their own full screen, without the top bar and sidebar.
export const BARE_PATHS = ['/', '/login', '/onboarding'];

/**
 * The top bar, sidebar and phone bar, drawn once for the whole app.
 *
 * This sits in the root layout rather than inside each page. A layout stays
 * mounted while the pages under it change, so the sidebar keeps its scroll
 * position when you pick a link far down it. When every page wrapped itself
 * in its own AppShell, each navigation brought a fresh sidebar scrolled back
 * to the top.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (BARE_PATHS.includes(pathname)) return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}
