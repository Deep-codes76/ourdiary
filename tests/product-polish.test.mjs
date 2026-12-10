import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

/** The text between JSX tags and inside string literals, roughly what a person reads. */
function visibleText(src) {
  const withoutComments = src.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');
  const between = [...withoutComments.matchAll(/>([^<>{}]+)</g)].map((m) => m[1]);
  const literals = [...withoutComments.matchAll(/'([^'\n]*)'|"([^"\n]*)"/g)].map((m) => m[1] ?? m[2]);
  return [...between, ...literals].join('\n');
}

test('the login page speaks plain English, with no setup jargon', () => {
  const text = visibleText(read('src', 'app', 'login', 'page.tsx'));
  for (const word of ['Supabase', 'Row Level', '.env', 'Cloud Auth', '(Sign Up)']) {
    assert.ok(!text.includes(word), `login shows "${word}"`);
  }
});

test('no real person’s name or address is used as an example', () => {
  const login = read('src', 'app', 'login', 'page.tsx');
  assert.ok(login.includes('placeholder="you@example.com"'));
  assert.ok(!/deepanshu/i.test(login));
});

test('Settings is five tabs, and the open tab lives in the address', () => {
  const settings = read('src', 'app', 'settings', 'page.tsx');
  for (const id of ['you', 'space', 'look', 'notifications', 'privacy']) {
    assert.ok(settings.includes(`{ id: '${id}'`), `tab ${id}`);
    assert.ok(settings.includes(`tab === '${id}'`), `panel ${id}`);
  }
  assert.ok(settings.includes("searchParams.get('tab')"));
  assert.ok(settings.includes('<CoupleInviteCard />'), 'the invite code moved here from the dashboard');
});

test('real accounts no longer see demo-only text or buttons', () => {
  const settings = read('src', 'app', 'settings', 'page.tsx');
  const text = visibleText(settings);
  for (const word of ['localStorage', 'Supabase', 'JSON', 'PWA']) {
    assert.ok(!text.includes(word), `settings shows "${word}"`);
  }
  // The reset button and its dialog only exist in the demo.
  assert.ok(settings.includes('{!isLiveUser && (\n            <button'));
  assert.ok(settings.includes('{!isLiveUser && showResetConfirm && ('));

  // The "switch viewpoints" tip only makes sense in the demo.
  const sidebar = read('src', 'components', 'layout', 'AppSidebar.tsx');
  const tip = sidebar.indexOf('switch viewpoints');
  assert.ok(tip > 0);
  assert.ok(sidebar.lastIndexOf('{!isLiveUser && (', tip) > 0, 'tip is wrapped in a demo-only check');
});

test('the top bar no longer repeats what the page already shows', () => {
  const navbar = read('src', 'components', 'layout', 'AppNavbar.tsx');
  assert.ok(!navbar.includes('daysTogether'), 'no days-together label');
  assert.ok(!navbar.includes('Local demo mode'), 'no demo/cloud label');
  assert.ok(!navbar.includes('href="/memories/new"'), 'Add a memory lives on the dashboard');
  // One log-out in the profile menu; the other is in Settings › You.
  assert.equal(navbar.split('onClick={handleLogout}').length - 1, 1);
  assert.ok(!read('src', 'components', 'layout', 'AppSidebar.tsx').includes('logout'));
});

test('the date wheel is called “Let’s plan the date” everywhere', () => {
  const places = [
    read('src', 'components', 'layout', 'navLinks.ts'),
    read('src', 'app', 'spin-wheel', 'page.tsx'),
    read('src', 'app', 'dashboard', 'page.tsx'),
  ];
  for (const src of places) {
    assert.ok(src.includes('Let’s plan the date'));
    assert.ok(!/date wheel/i.test(visibleText(src)));
  }
});

test('the 3D train view is gone, and the 2D views stay', () => {
  const modes = read('src', 'features', 'journey', 'JourneyModes.tsx');
  assert.ok(!modes.includes("'3d'"));
  assert.ok(modes.includes('<WorldJourney />'));
  assert.ok(modes.includes('<ToyTrainJourney />'));
  for (const gone of ['TrainScene.tsx', 'SplineTrain.tsx']) {
    assert.ok(!fs.existsSync(path.join(root, 'src', 'components', 'three', gone)), gone);
  }
  assert.ok(!read('package.json').includes('@splinetool'));
});
