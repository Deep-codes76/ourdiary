import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DRAWER_GROUPS, UNGROUPED_TITLE, groupDrawerItems, groupForPath, linkForPath } from '../src/lib/features/nav-groups.ts';

const root = process.cwd();
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

/** Every destination in the menu (Today aside), read from the shared list. */
function drawerHrefs() {
  const links = read('src', 'components', 'layout', 'navLinks.ts');
  const list = links.slice(links.indexOf('export const NAV_LINKS'));
  return [...list.matchAll(/href: '([^']+)'/g)].map((m) => m[1]);
}

test('every drawer destination is in exactly one group, so nothing went missing', () => {
  const hrefs = drawerHrefs();
  assert.ok(hrefs.length >= 30, `expected the full drawer, found ${hrefs.length}`);
  const grouped = DRAWER_GROUPS.flatMap((g) => g.hrefs);
  for (const href of hrefs) {
    const count = grouped.filter((h) => h === href).length;
    assert.equal(count, 1, `${href} appears in ${count} groups`);
  }
  // And no group points at a page the drawer no longer offers.
  for (const href of grouped) assert.ok(hrefs.includes(href), `group names ${href}, which the drawer does not offer`);
});

test('the menu opens on a handful of short sections', () => {
  assert.ok(DRAWER_GROUPS.length <= 8);
  // Memories is the largest, at nine: every way of looking back sits there.
  for (const g of DRAWER_GROUPS) assert.ok(g.hrefs.length >= 2 && g.hrefs.length <= 9, `${g.title} has ${g.hrefs.length}`);
});

test('desktop and phone build their menus from the one shared list', () => {
  for (const file of ['AppSidebar.tsx', 'MobileNav.tsx']) {
    const src = read('src', 'components', 'layout', file);
    assert.ok(src.includes('groupDrawerItems(NAV_LINKS)'), `${file} groups the shared list`);
    assert.equal(/href: '\/(?!chat|memories|games)[a-z-]+'/.test(src), false, `${file} names no page of its own`);
  }
  assert.ok(!fs.existsSync(path.join(root, 'src', 'components', 'layout', 'exploreNav.ts')));
});

test('Us and Our World live in Settings, not in the menu', () => {
  const hrefs = drawerHrefs();
  assert.ok(!hrefs.includes('/us'));
  assert.ok(!hrefs.includes('/world'));
  assert.equal(linkForPath('/us'), '/settings');
  assert.equal(linkForPath('/world/river'), '/settings');
  assert.equal(linkForPath('/usual'), '/usual', '"/us" must not swallow a page that only starts the same');
  const settings = read('src', 'app', 'settings', 'page.tsx');
  assert.ok(settings.includes('href="/us"'));
  assert.ok(settings.includes('href="/world"'));
});

test('the sidebar is drawn once, in the root layout, so it keeps its scroll', () => {
  // When each page wrapped itself in AppShell, every navigation built a new
  // sidebar, scrolled back to the top.
  const layout = read('src', 'app', 'layout.tsx');
  assert.ok(layout.includes('<AppFrame>{children}</AppFrame>'));
  const offenders = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'page.tsx' && fs.readFileSync(p, 'utf8').includes('AppShell')) offenders.push(path.relative(root, p));
    }
  };
  walk(path.join(root, 'src', 'app'));
  assert.deepEqual(offenders, [], 'pages that draw their own shell');
});

test('the shared frame matches the server on its first pass in the browser', () => {
  // The frame sits in a Suspense boundary that React fills in after the diary
  // has loaded. Going by isHydrated alone, the browser drew the full shell
  // over the server's placeholder and React threw the page away as a mismatch.
  const shell = read('src', 'components', 'layout', 'AppShell.tsx');
  assert.match(shell, /useSyncExternalStore\(noopSubscribe, \(\) => true, \(\) => false\)/);
  assert.ok(shell.includes('if (!isHydrated || !inBrowser)'));
  // The dev check for instant navigation cannot see a page behind that
  // placeholder, so it only checks pages that ask for it.
  assert.match(read('next.config.ts'), /validationLevel: 'manual-warning'/);
});

test('a feature added later but never grouped still shows up', () => {
  const items = [{ href: '/gallery' }, { href: '/brand-new-feature' }];
  const out = groupDrawerItems(items);
  assert.deepEqual(out.map((g) => g.title), ['Memories', UNGROUPED_TITLE]);
  assert.equal(out.at(-1).items[0].href, '/brand-new-feature');
  // Groups with nothing to show are left out rather than drawn empty.
  assert.equal(groupDrawerItems([{ href: '/gallery' }]).length, 1);
});

test('the drawer opens on the section holding the current page', () => {
  assert.equal(groupForPath('/letters'), 'Little gestures');
  assert.equal(groupForPath('/world/forest'), 'Settings & privacy', 'Our World opens from Settings');
  assert.equal(groupForPath('/settings'), 'Settings & privacy');
  assert.equal(groupForPath('/dashboard'), null, 'Today sits above the sections and opens none');
  assert.equal(groupForPath('/memories/abc'), 'Memories');
  assert.equal(groupForPath('/gallery-extra'), null, '"/gallery" must not match a different page that starts the same');
});

test('nothing can push the page wider than a phone', () => {
  // The toast stack was full-width plus a right inset: 400px on a 390px
  // phone, so it started 10px off the left edge and the page could be
  // dragged sideways on every screen.
  const toast = read('src', 'components', 'ui', 'ToastContainer.tsx');
  assert.ok(toast.includes('left-4 right-4 sm:left-auto'));
  assert.equal(/right-4[^"]*max-w-sm w-full/.test(toast), false);

  // A grid with only breakpoint columns gets an implicit auto column below
  // the breakpoint, which grows to its widest content. One long title
  // widened the page.
  const offenders = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.tsx') && /className="grid( gap-[0-9.]+)? (sm|md|lg|xl):grid-cols-/.test(fs.readFileSync(p, 'utf8'))) offenders.push(path.relative(root, p));
    }
  };
  walk(path.join(root, 'src'));
  assert.deepEqual(offenders, [], 'grids without a base column');

  // The safety net, with clip rather than hidden so the sticky top bar works.
  const css = read('src', 'app', 'globals.css');
  const base = css.slice(css.indexOf('@layer base'));
  assert.match(base, /html \{[^}]*overflow-x: clip;/);
  assert.match(base, /body \{[^}]*overflow-x: clip;/);
  assert.equal(/body \{[^}]*overflow-x: hidden;/.test(base), false, 'hidden would break position: sticky');
});
