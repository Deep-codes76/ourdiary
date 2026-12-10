import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');

/** The text between JSX tags and inside string literals, roughly what a person reads. */
function visibleText(src) {
  const withoutComments = src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    // A console message is for whoever runs the app, not the person signing in.
    .replace(/console\.\w+\(\s*'[^']*'\s*\);/g, '');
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

test('the top bar keeps its labels and Add memory, in plain words, with one log-out', () => {
  const navbar = read('src', 'components', 'layout', 'AppNavbar.tsx');
  assert.ok(navbar.includes('Day ${daysTogether} together'), 'days-together label');
  assert.ok(navbar.includes("'Local demo mode'"), 'demo / private label');
  assert.ok(navbar.includes('href="/memories/new"'), 'Add memory');
  assert.ok(!/Authentication|Database/.test(navbar), 'no technical tooltip');
  // One log-out in the profile menu; the other is in Settings › You.
  assert.equal(navbar.split('onClick={handleLogout}').length - 1, 1);
  assert.ok(!read('src', 'components', 'layout', 'AppSidebar.tsx').includes('logout'));
});

test('the login page opens on the demo buttons, with no demo box above them', () => {
  const login = read('src', 'app', 'login', 'page.tsx');
  assert.ok(!login.includes('Demo mode</span>'));
  assert.ok(login.includes('Just looking? Try demo space, no account needed'));
  // The divider words sit on one line between two rules.
  assert.ok(login.includes('whitespace-nowrap text-[11px] text-slate-500 font-semibold">\n              Sign in with email for your own space'));
});

test('email and password never open the demo; only the Alex and Maya buttons do', () => {
  const login = read('src', 'app', 'login', 'page.tsx');
  assert.ok(!login.includes('Enter Demo Space'));
  // With no database connected, the form says so and stays on the page.
  const start = login.indexOf('if (!isSupabaseLive) {');
  const noDatabase = login.slice(start, login.indexOf('try {', start));
  assert.ok(noDatabase.includes('setErrorMsg(NOT_CONNECTED)'));
  assert.ok(!noDatabase.includes('router.push'));
  // The demo profiles are switched to in one place: the Alex and Maya buttons.
  assert.equal(login.split('switchProfile(').length - 1, 1);
  const demoButtons = login.indexOf('const handleDemoSignIn');
  assert.ok(demoButtons > 0 && login.indexOf('switchProfile(') > demoButtons);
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
