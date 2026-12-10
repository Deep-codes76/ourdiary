// How the app's navigation is grouped, on the desktop sidebar and in the
// phone's "More" drawer alike.
//
// Thirty destinations in one list was a wall. They are grouped into six
// folding sections under Today, so the menu opens on a few short headings
// and only the section you open unfolds.
//
// Import-free so tests/nav-groups.test.mjs can load it directly. Groups name
// pages by href only; src/components/layout/navLinks.ts supplies each page's
// label and icon, so a page is never described in two places.

export interface DrawerGroup {
  title: string;
  hrefs: string[];
}

export const DRAWER_GROUPS: DrawerGroup[] = [
  {
    title: 'Memories',
    hrefs: ['/memories', '/gallery', '/memory-book', '/globe', '/photo-of-the-day', '/year-review', '/our-stats', '/journey', '/music'],
  },
  { title: 'Plan together', hrefs: ['/calendar', '/spin-wheel', '/date-ideas', '/countdowns', '/bucket-list', '/budget'] },
  { title: 'Talk & play', hrefs: ['/chat', '/games', '/quizzes', '/daily-spark', '/habits'] },
  { title: 'Little gestures', hrefs: ['/letters', '/coupons', '/surprises', '/gifts'] },
  { title: 'Far apart', hrefs: ['/long-distance', '/trips', '/care-packages'] },
  { title: 'Settings & privacy', hrefs: ['/settings', '/notifications', '/privacy'] },
];

/**
 * Pages that have no menu entry of their own and are reached from inside
 * another one. Us and Our World open from Settings, so while you are on
 * either, Settings is the link that lights up.
 */
export const PATH_PARENTS: Record<string, string> = {
  '/us': '/settings',
  '/world': '/settings',
};

/** True when `href` is the page you are on, or a page beneath it. */
export function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** The menu link that stands for the page you are on, if any. */
export function linkForPath(pathname: string): string {
  for (const [child, parent] of Object.entries(PATH_PARENTS)) {
    if (isUnder(pathname, child)) return parent;
  }
  return pathname;
}

/** The title used for anything not yet placed in a group. */
export const UNGROUPED_TITLE = 'More';

/**
 * Sorts the drawer's items into their groups, in the groups' own order.
 *
 * An item that no group names is not dropped: it lands in a final group of
 * its own. A feature added to the drawer and forgotten here is still one tap
 * away, rather than silently vanishing from the phone.
 */
export function groupDrawerItems<T extends { href: string }>(
  items: T[],
  groups: DrawerGroup[] = DRAWER_GROUPS
): { title: string; items: T[] }[] {
  const byHref = new Map(items.map((item) => [item.href, item]));
  const placed = new Set<string>();
  const out: { title: string; items: T[] }[] = [];
  for (const group of groups) {
    const found: T[] = [];
    for (const href of group.hrefs) {
      const item = byHref.get(href);
      if (item && !placed.has(href)) {
        found.push(item);
        placed.add(href);
      }
    }
    if (found.length) out.push({ title: group.title, items: found });
  }
  const rest = items.filter((item) => !placed.has(item.href));
  if (rest.length) out.push({ title: UNGROUPED_TITLE, items: rest });
  return out;
}

/** The group holding the page you are on, so the menu opens there. */
export function groupForPath(pathname: string, groups: DrawerGroup[] = DRAWER_GROUPS): string | null {
  const path = linkForPath(pathname);
  for (const group of groups) {
    for (const href of group.hrefs) {
      if (isUnder(path, href)) return group.title;
    }
  }
  return null;
}
