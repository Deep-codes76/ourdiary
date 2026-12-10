'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDiary } from '@/store/DiaryContext';
import { SecureImage } from '@/components/ui/SecureImage';
import { HeartHandshake, Sparkles, ChevronDown } from 'lucide-react';
import { NAV_LINKS, TODAY_LINK, type NavLink } from './navLinks';
import { groupDrawerItems, groupForPath, isUnder, linkForPath } from '@/lib/features/nav-groups';

function SidebarLink({ item, pathname }: { item: NavLink; pathname: string }) {
  const isActive = isUnder(linkForPath(pathname), item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={isActive ? 'page' : undefined}
      className={`flex items-center justify-between px-3 py-2 rounded-full font-medium text-sm transition-colors duration-200 group ${
        isActive
          ? 'bg-surface text-ink font-semibold shadow-card ring-1 ring-line'
          : 'text-slate-600 hover:text-ink hover:bg-surface/70'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`p-1.5 rounded-full transition-colors shrink-0 ${
            isActive ? 'bg-primary text-on-primary' : 'bg-slate-100 text-slate-500 group-hover:text-primary'
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>
        <span className="truncate">{item.name}</span>
      </div>
      {item.badge && (
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 shrink-0">
          {item.badge}
        </span>
      )}
    </Link>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const { data, isLiveUser } = useDiary();
  const groups = groupDrawerItems(NAV_LINKS);
  const currentGroup = groupForPath(pathname);
  // Only sections you opened or closed by hand are recorded; the rest follow
  // the page you are on.
  const [toggled, setToggled] = React.useState<Record<string, boolean>>({});

  return (
    <aside className="hidden lg:flex flex-col w-64 border-r border-line bg-canvas p-4 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
      {/* Couple Mini Banner */}
      <div className="p-3.5 mb-5 rounded-[1.25rem] border border-line flex items-center gap-3 shrink-0 bg-hero-soft">
        <div className="flex -space-x-3 items-center">
          <SecureImage
            src={data.couple.user1.avatar}
            alt={data.couple.user1.name}
            className="w-10 h-10 rounded-full object-cover ring-2 ring-surface"
          />
          <SecureImage
            src={data.couple.user2.avatar}
            alt={data.couple.user2.name}
            className="w-10 h-10 rounded-full object-cover ring-2 ring-surface"
          />
        </div>
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-ink truncate">{data.couple.name}</p>
          <p className="text-[11px] text-ink-muted flex items-center gap-1">
            <HeartHandshake className="w-3 h-3 text-primary" />
            Together since {data.couple.startDate.split('-')[0]}
          </p>
        </div>
      </div>

      {/* Today on its own, then the sections. A section opens by itself
          when it holds the page you are on; any other you open stays open,
          because the sidebar now lives in the root layout and is not rebuilt
          on every page. */}
      <nav className="flex-1 space-y-1 shrink-0" aria-label="Main">
        <SidebarLink item={TODAY_LINK} pathname={pathname} />

        <div className="pt-3 space-y-1">
          {groups.map((group) => {
            const isOpen = toggled[group.title] ?? group.title === currentGroup;
            const panelId = `sidebar-group-${group.title.replace(/[^a-z]+/gi, '-').toLowerCase()}`;
            return (
              <section key={group.title}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setToggled((t) => ({ ...t, [group.title]: !isOpen }))}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-full text-left hover:bg-surface/70 transition-colors"
                >
                  <span
                    className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                      group.title === currentGroup ? 'text-primary' : 'text-ink-muted'
                    }`}
                  >
                    {group.title}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`w-4 h-4 shrink-0 text-ink-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && (
                  <div id={panelId} className="space-y-1 pb-2">
                    {group.items.map((item) => (
                      <SidebarLink key={item.href} item={item} pathname={pathname} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </nav>

      {/* Demo only: a way into a real space, and a tip about switching
          between the two sample partners, which real accounts cannot do. */}
      {!isLiveUser && (
        <div className="mt-auto pt-4 border-t border-line space-y-2.5 shrink-0">
          <Link
            href="/login"
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-on-primary font-semibold text-xs shadow-cta transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sign in to your space</span>
          </Link>

          <div className="p-3.5 rounded-[1.25rem] bg-purple-50 text-xs text-purple-900">
            <div className="flex items-center gap-1.5 font-semibold text-purple-800 mb-1">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              A small tip
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              You can switch viewpoints in the top bar to leave private notes & surprises!
            </p>
          </div>
        </div>
      )}
    </aside>
  );
}
