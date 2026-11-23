import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// ==============================================================================
// TEST SUITE: Authorization & Security
//
// These tests read the real migrations and route handlers and assert on what
// they actually contain. Earlier versions of this file re-implemented the
// rules inside the test and checked that copy, which proved nothing about the
// shipped code.
// ==============================================================================

const sqlFile = (name) =>
  fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', name), 'utf8').replace(/\r\n/g, '\n');
const sourceFile = (...p) =>
  fs.readFileSync(path.join(process.cwd(), ...p), 'utf8').replace(/\r\n/g, '\n');

/** The text of the last `CREATE POLICY "<name>" ON public.<table>` across all migrations, in order. */
function latestPolicy(policyName, table) {
  const dir = path.join(process.cwd(), 'supabase', 'migrations');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let latest = null;
  for (const file of files) {
    const sql = sqlFile(file);
    const re = new RegExp(`CREATE POLICY "${policyName}"\\s+ON public\\.${table}[\\s\\S]*?;`, 'g');
    for (const match of sql.matchAll(re)) latest = { file, text: match[0] };
  }
  return latest;
}

test('Private Notes Security: the current select policy only exposes private notes to their author (or when the author opts in)', () => {
  const policy = latestPolicy('Notes select policy', 'memory_notes');
  assert.ok(policy, 'a select policy for memory_notes must exist');
  assert.ok(policy.text.includes("visibility = 'shared' AND public.can_access_memory(memory_id)"));
  assert.ok(policy.text.includes("visibility = 'private' AND author_id = auth.uid()"));
  // Every other branch that exposes a private note must be the author's explicit opt-in.
  const privateBranches = policy.text.match(/visibility = 'private'[^)]*\)?/g) || [];
  for (const branch of privateBranches) {
    assert.ok(
      branch.includes('author_id = auth.uid()') || branch.includes('visible_when_locked = true'),
      `unexpected private-note branch: ${branch}`
    );
  }
});

test('Private Notes Security: a locked note content is masked for the partner by the feed view', () => {
  const sql = sqlFile('20261014000012_note_visible_when_locked.sql');
  assert.ok(sql.includes('memory_notes_feed'));
  assert.ok(sql.includes('security_invoker = true'));
  assert.ok(sql.includes("visibility = 'private' AND author_id <> auth.uid() THEN NULL"));
});

test('Private Notes Security: only the author can update or delete a note', () => {
  const sql = sqlFile('20261014000002_rls_policies.sql');
  const update = sql.slice(sql.indexOf('"Notes update policy"'), sql.indexOf('"Notes delete policy"'));
  const del = sql.slice(sql.indexOf('"Notes delete policy"'), sql.indexOf('-- 9. MEMORY REACTIONS'));
  assert.ok(update.includes('author_id = auth.uid()'));
  assert.ok(del.includes('author_id = auth.uid()'));
});

test('Time Capsule Security: the current letters select policy hides drafts and locked letters from the recipient', () => {
  const policy = latestPolicy('Letters select policy', 'letters');
  assert.ok(policy, 'a select policy for letters must exist');
  assert.equal(policy.file, '20261103000022_letters_drafts_private_recipient_read_only.sql');
  assert.ok(policy.text.includes('public.is_couple_member(couple_id)'));
  assert.ok(policy.text.includes('author_id = auth.uid()'));
  assert.ok(policy.text.includes("status <> 'draft'"));
  assert.ok(policy.text.includes('unlock_at <= now()'));
  assert.ok(policy.text.includes("status = 'opened'"));
});

test('Time Capsule Security: a recipient may only mark a received letter as read', () => {
  const sql = sqlFile('20261103000022_letters_drafts_private_recipient_read_only.sql');
  assert.ok(sql.includes('letters_recipient_may_only_open'));
  for (const column of ['title', 'content', 'unlock_at', 'author_id', 'recipient_id', 'couple_id']) {
    assert.ok(sql.includes(`NEW.${column}`), `trigger must guard ${column}`);
  }
});

test('Couple Limit Security: a database trigger blocks a third member', () => {
  const sql = sqlFile('20261014000001_initial_schema.sql');
  assert.ok(sql.includes('CREATE TRIGGER enforce_max_two_members'));
  assert.ok(sql.includes('BEFORE INSERT ON public.couple_members'));
  assert.ok(sql.includes('member_count >= 2'));
  assert.ok(sql.includes('strictly limited to exactly two partners'));
});

test('Upload Signature Security: the sign-upload route checks configuration, session and couple membership, in that order', () => {
  const route = sourceFile('src', 'app', 'api', 'media', 'sign-upload', 'route.ts');
  const configured = route.indexOf('isCloudinaryConfigured');
  const session = route.indexOf('Unauthorized');
  const member = route.indexOf('Forbidden');
  const sign = route.indexOf('generateUploadSignature(');
  assert.ok(configured !== -1 && session !== -1 && member !== -1 && sign !== -1);
  assert.ok(configured < session && session < member && member < sign, 'the signature must only be issued after every check');
  assert.ok(route.includes('status: 503'));
  assert.ok(route.includes('status: 401'));
  assert.ok(route.includes('status: 403'));
  assert.ok(route.includes('ourdiary/${coupleId}'), 'uploads must be confined to the couple folder');
});

test('RLS Policies SQL Verification: Confirms RLS on all 10 tables', () => {
  const rlsFilePath = path.join(process.cwd(), 'supabase', 'migrations', '20261014000002_rls_policies.sql');
  assert.ok(fs.existsSync(rlsFilePath), 'RLS policy migration file must exist');

  const content = fs.readFileSync(rlsFilePath, 'utf8');

  const expectedTables = [
    'profiles',
    'couples',
    'couple_members',
    'memories',
    'memory_media',
    'memory_notes',
    'memory_reactions',
    'events',
    'letters',
    'bucket_items',
  ];

  for (const table of expectedTables) {
    const rlsStatement = `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`;
    assert.ok(
      content.includes(rlsStatement),
      `Expected ${table} to have Row Level Security enabled: "${rlsStatement}"`
    );
  }

  // Verify private notes policy explicitly requires author_id = auth.uid()
  assert.ok(
    content.includes("visibility = 'private' AND") && content.includes('author_id = auth.uid()'),
    'Private notes policy must strictly require author_id = auth.uid()'
  );
});

// ==============================================================================
// TEST SUITE: Couple onboarding (create / re-login / join by invite code)
// ==============================================================================

const migration6 = () =>
  fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000006_create_and_join_couple_rpc.sql'),
    'utf8'
  ).replace(/\r\n/g, '\n');
const read = (...p) => fs.readFileSync(path.join(process.cwd(), ...p), 'utf8').replace(/\r\n/g, '\n');

test('Couple RPC migration: join/create functions exist, are SECURITY DEFINER and granted to authenticated', () => {
  const sql = migration6();
  for (const fn of ['join_couple_by_code', 'create_couple_space', 'get_my_couple']) {
    assert.ok(sql.includes(`FUNCTION public.${fn}`), `${fn} must be defined`);
    assert.ok(sql.includes(`GRANT EXECUTE ON FUNCTION public.${fn}`), `${fn} must be granted`);
  }
  assert.ok(sql.includes('SECURITY DEFINER SET search_path = public'));
});

test('Couple RPC migration: join enforces 2-member limit and creates a partner membership', () => {
  const sql = migration6();
  assert.ok(sql.includes('member_count >= 2'));
  assert.ok(sql.includes("'partner'"));
  assert.ok(sql.includes('Invalid invite code'));
});

test('Couple RPC migration: create is idempotent so re-login never makes a second space', () => {
  const sql = migration6();
  const createFn = sql.slice(sql.indexOf('FUNCTION public.create_couple_space'));
  assert.ok(
    createFn.indexOf('RETURN result;') < createFn.indexOf('INSERT INTO public.couples'),
    'existing couple must be returned before any INSERT INTO couples'
  );
});

test('Couple RLS: couples are no longer readable by every authenticated user', () => {
  const sql = migration6();
  assert.ok(!/USING\s*\(\s*public\.is_couple_member\(id\)\s*OR\s+invite_code IS NOT NULL/.test(sql));
  assert.ok(sql.includes('USING (public.is_couple_member(id))'));
});

test('Client: onboarding/login use the shared helpers and never silently swallow errors', () => {
  const login = read('src', 'app', 'login', 'page.tsx');
  const onboarding = read('src', 'app', 'onboarding', 'page.tsx');
  assert.ok(login.includes('fetchMyCouple'));
  assert.ok(!login.includes('.maybeSingle()'), 'login must not use maybeSingle (fails on >1 rows)');
  assert.ok(onboarding.includes('joinCoupleByCodeRemote'));
  assert.ok(onboarding.includes('createCoupleSpaceRemote'));
  assert.ok(!onboarding.includes(".from('couples')"), 'onboarding must not query couples directly');
  assert.ok(onboarding.includes("loadExistingCoupleSpace(authenticatedUser.id, foundCouple, 'partner')"));
});

test('Client: DiaryContext keeps DB invite code/id and ignores caches of other couples', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  assert.ok(ctx.includes('inviteCode: remoteCouple.invite_code'));
  assert.ok(ctx.includes('parsed.couple?.id === remoteCouple.id'));
});

test('Couple RLS: no direct INSERT policy on couple_members after migration 06', () => {
  const sql = migration6();
  assert.ok(sql.includes('DROP POLICY IF EXISTS "Couple members join policy"'));
  assert.ok(!/CREATE POLICY "Couple members join policy"/.test(sql));
});

test('Migration 07: create/join ensure the caller has a profile row (avoids FK 409)', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000007_backfill_profiles.sql'),
    'utf8'
  );
  assert.ok(sql.includes('INSERT INTO public.profiles'));
  assert.equal((sql.match(/ON CONFLICT \(id\) DO NOTHING/g) || []).length, 3);
  assert.ok(sql.includes('FUNCTION public.create_couple_space'));
  assert.ok(sql.includes('FUNCTION public.join_couple_by_code'));
});

// ==============================================================================
// TEST SUITE: Security hardening (no raw errors leaked, security headers set)
// ==============================================================================

test('Security: next.config.ts sends baseline security headers on every route', () => {
  const cfg = read('next.config.ts');
  assert.ok(cfg.includes("'X-Frame-Options'"));
  assert.ok(cfg.includes("'X-Content-Type-Options'"));
  assert.ok(cfg.includes('nosniff'));
  assert.ok(cfg.includes('Strict-Transport-Security'));
  assert.ok(cfg.includes('async headers()'));
});

test('Security: login/onboarding route raw Supabase errors through friendlyAuthError', () => {
  const login = read('src', 'app', 'login', 'page.tsx');
  const onboarding = read('src', 'app', 'onboarding', 'page.tsx');
  assert.ok(login.includes('friendlyAuthError'));
  assert.ok(onboarding.includes('friendlyAuthError'));
  assert.ok(!/setErrorMsg\(error\.message\)/.test(login), 'raw error.message must not reach the UI');
  assert.ok(!/setJoinError\(err\?\.message/.test(onboarding), 'raw err.message must not reach the UI');
});

test('Security: a failed couple lookup on login never dead-ends the user', () => {
  const login = read('src', 'app', 'login', 'page.tsx');
  assert.ok(login.includes('lookupFailed'));
  assert.ok(login.includes("router.push('/onboarding')"));
});

test('Security: secrets stay server-side (no Cloudinary/Supabase secret in client bundle code)', () => {
  const client = read('src', 'lib', 'supabase', 'client.ts');
  assert.ok(!client.includes('SERVICE_ROLE'));
  assert.ok(!client.includes('API_SECRET'));
  const cloudinary = read('src', 'lib', 'cloudinary', 'server.ts');
  assert.ok(cloudinary.includes("'use client'") === false);
});

test('Security: import validate API route requires auth and caps body size', () => {
  const route = read('src', 'app', 'api', 'import', 'validate', 'route.ts');
  assert.ok(route.includes('MAX_BODY_BYTES'));
  assert.ok(route.includes('getSupabaseServerClient'));
  assert.ok(route.includes('Unauthorized'));
  assert.ok(/status: 413/.test(route), 'must reject oversized bodies with 413');
});

// ==============================================================================
// TEST SUITE: Memory persistence (survives logout/login)
// ==============================================================================

test('Migration 08: memories table gains perspective/tags columns', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000008_memories_persistence_columns.sql'),
    'utf8'
  );
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS perspective_user1'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS perspective_user2'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS tags'));
});

test('Memories helper: fetch/create/update/delete all target the memories table', () => {
  const src = read('src', 'lib', 'supabase', 'memories.ts');
  assert.ok(src.includes("from('memories')"));
  assert.ok(src.includes('export async function fetchMemoriesRemote'));
  assert.ok(src.includes('export async function createMemoryRemote'));
  assert.ok(src.includes('export async function updateMemoryRemote'));
  assert.ok(src.includes('export async function deleteMemoryRemote'));
});

test('DiaryContext: loading a couple space fetches real memories from the database', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  assert.ok(ctx.includes('fetchMemoriesRemote'));
  assert.ok(ctx.includes('createMemoryRemote'));
  assert.ok(ctx.includes('updateMemoryRemote'));
  assert.ok(ctx.includes('deleteMemoryRemote'));
  // loadExistingCoupleSpace must be async so it can await the fetch
  assert.ok(/const loadExistingCoupleSpace = async \(/.test(ctx));
});

// ==============================================================================
// TEST SUITE: Persisting the remaining features (events, letters, bucket list,
// love coupons, spin wheel, daily spark, memory notes/photos)
// ==============================================================================

test('Migration 09: new tables exist with RLS enabled and policies scoped by couple membership', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000009_persist_remaining_features.sql'),
    'utf8'
  );
  for (const table of ['memory_photos', 'love_coupons', 'spin_wheel_options', 'daily_spark_answers']) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS public.${table}`), `${table} must be created`);
    assert.ok(
      sql.includes(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`),
      `${table} must enable RLS`
    );
  }
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS passcode'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS is_locked'));
  assert.ok(sql.includes("UNIQUE (couple_id, question_id, answer_date, user_id)"));
});

test('Sync helpers: every remaining feature has fetch/create helpers wired to its table', () => {
  const src = read('src', 'lib', 'supabase', 'sync.ts');
  const tables = [
    'events', 'letters', 'bucket_items', 'love_coupons',
    'spin_wheel_options', 'daily_spark_answers', 'memory_notes', 'memory_photos',
  ];
  for (const table of tables) {
    assert.ok(src.includes(`from('${table}')`), `sync.ts must query ${table}`);
  }
});

test('DiaryContext: loading a couple space fetches all persisted features in parallel', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  for (const fn of [
    'fetchEventsRemote', 'fetchLettersRemote', 'fetchBucketListRemote',
    'fetchLoveCouponsRemote', 'fetchWheelOptionsRemote', 'fetchDailySparkAnswersRemote',
    'fetchMemoryNotesForMemoriesRemote', 'fetchMemoryPhotosForMemoriesRemote',
  ]) {
    assert.ok(ctx.includes(fn), `loadExistingCoupleSpace must call ${fn}`);
  }
});

test('DiaryContext: ephemeral state (heartbeat/mood/soundtrack) is NOT sent to the database', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  // sendHeartbeatPing / sendWarmHug / updateMoodBeacon / toggleSoundtrack bodies
  // must not reference any remote write helper.
  const forbidden = [
    'createEventRemote', 'createLetterRemote', 'createMemoryRemote', 'createBucketItemRemote',
  ];
  const heartbeatFnMatch = ctx.match(/const sendHeartbeatPing = [\s\S]*?\n  };/);
  const warmHugFnMatch = ctx.match(/const sendWarmHug = [\s\S]*?\n  };/);
  const moodFnMatch = ctx.match(/const updateMoodBeacon = [\s\S]*?\n  };/);
  assert.ok(heartbeatFnMatch && warmHugFnMatch && moodFnMatch, 'expected functions must exist');
  for (const fn of forbidden) {
    assert.ok(!heartbeatFnMatch[0].includes(fn));
    assert.ok(!warmHugFnMatch[0].includes(fn));
    assert.ok(!moodFnMatch[0].includes(fn));
  }
});

test('Migration 10: passcode-locked private notes are fetchable by the couple, not just the author', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000010_private_note_passcode_visibility.sql'),
    'utf8'
  );
  assert.ok(sql.includes("passcode IS NOT NULL AND public.can_access_memory(memory_id)"));
  // A true private note (no passcode) must still be author-only.
  assert.ok(sql.includes("visibility = 'private' AND author_id = auth.uid()"));
});

// ==============================================================================
// TEST SUITE: Consistent sync-failure toasts + lock/unlock replaces passcode
// ==============================================================================

test('Reliability: every background database write shows a toast on failure, not just console.error', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  const lines = ctx.split('\n');
  const silent = [];
  lines.forEach((line, i) => {
    if (!line.includes("console.error('[OurDiary] Failed")) return;
    // The toast call is on the same line or one of the next couple of lines.
    const nearby = lines.slice(i, i + 3).join('\n');
    if (!nearby.includes('showToast(')) silent.push(line.trim());
  });
  assert.deepEqual(silent, [], 'every failed-sync console.error must be paired with a showToast');

  const failureCount = (ctx.match(/console\.error\('\[OurDiary\] Failed/g) || []).length;
  assert.ok(failureCount >= 20, 'expected at least 20 handled background writes');
});

test('Security: passcode notes are gone — replaced by a real server-enforced lock/unlock toggle', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  const sync = read('src', 'lib', 'supabase', 'sync.ts');
  const types = read('src', 'types', 'index.ts');
  const notePage = read('src', 'app', 'memories', '[id]', 'page.tsx');

  assert.ok(ctx.includes('const toggleNoteLock ='));
  assert.ok(!ctx.includes('const unlockNote ='));
  assert.ok(!sync.includes('passcode'));
  assert.ok(!sync.includes('is_locked'));
  assert.ok(!types.includes('passcode'));
  assert.ok(!notePage.includes('passcode'));
  assert.ok(!notePage.includes('unlockNote'));
});

test('Migration 11: drops passcode columns and restores the plain author-only private-note policy', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000011_replace_passcode_with_lock_toggle.sql'),
    'utf8'
  );
  assert.ok(sql.includes('DROP COLUMN IF EXISTS passcode'));
  assert.ok(sql.includes('DROP COLUMN IF EXISTS is_locked'));
  assert.ok(sql.includes("visibility = 'private' AND author_id = auth.uid()"));
  assert.ok(!sql.includes('passcode IS NOT NULL'));
});

// ==============================================================================
// TEST SUITE: "Show locked note on partner's dashboard" — real content masking
// ==============================================================================

test('Migration 12: visible_when_locked column, RLS widened, and a content-masking view exist', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000012_note_visible_when_locked.sql'),
    'utf8'
  );
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS visible_when_locked'));
  assert.ok(sql.includes('visible_when_locked = true'));
  assert.ok(sql.includes('CREATE OR REPLACE VIEW public.memory_notes_feed'));
  assert.ok(sql.includes('security_invoker = true'));
  // The view must null out content for anyone but the author while locked —
  // this is what makes the feature real protection, not a UI illusion.
  assert.ok(sql.includes("WHEN visibility = 'private' AND author_id <> auth.uid() THEN NULL"));
  assert.ok(sql.includes('GRANT SELECT ON public.memory_notes_feed TO authenticated'));
});

test('Sync: notes are read through the masking view, never the raw table, for both fetch paths', () => {
  const sync = read('src', 'lib', 'supabase', 'sync.ts');
  assert.ok(sync.includes("from('memory_notes_feed')"));
  // Writes still go to the real table (the view has no writable content column).
  assert.ok(sync.includes("from('memory_notes')\n    .insert"));
  assert.ok(sync.includes("from('memory_notes').update"));
  assert.ok(sync.includes("from('memory_notes').delete"));
});

test('DiaryContext: toggling note visibility-when-locked syncs to the database', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  assert.ok(ctx.includes('const toggleNoteVisibleWhenLocked ='));
  assert.ok(ctx.includes('visibleWhenLocked: nextValue'));
});

test('Dashboard: locked-note teaser list never references note content, only its existence', () => {
  const dash = read('src', 'app', 'dashboard', 'page.tsx');
  assert.ok(dash.includes('lockedNoteTeasers'));
  assert.ok(!/\{note\.content\}/.test(dash), 'dashboard must never render a locked note\'s content');
});

// ==============================================================================
// TEST SUITE: Couple photo + individual photo uploads
// ==============================================================================

test('Migration 13: couples.photo_url and profiles.avatar_url columns exist', () => {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'supabase', 'migrations', '20261014000013_couple_and_profile_photos.sql'),
    'utf8'
  );
  assert.ok(sql.includes('ALTER TABLE public.couples'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS photo_url'));
  assert.ok(sql.includes('ALTER TABLE public.profiles'));
  assert.ok(sql.includes('ADD COLUMN IF NOT EXISTS avatar_url'));
});

test('Cloudinary upload helper validates file type/size before uploading', () => {
  const src = read('src', 'lib', 'cloudinary', 'upload.ts');
  assert.ok(src.includes("file.type.startsWith('image/')"));
  assert.ok(src.includes('file.size > maxBytes'));
  assert.ok(src.includes('/api/media/sign-upload'));
});

test('Profile photo sync: avatar writes go through RLS-scoped self-update, never the partner\'s row', () => {
  const sync = read('src', 'lib', 'supabase', 'profiles.ts');
  assert.ok(sync.includes("from('profiles').update"));
  assert.ok(sync.includes(".eq('id', userId)"));

  const ctx = read('src', 'store', 'DiaryContext.tsx');
  assert.ok(ctx.includes('profileId === data.activeProfileId'));
});

test('Settings UI: upload is only offered for your own profile in live mode', () => {
  const settings = read('src', 'app', 'settings', 'page.tsx');
  assert.ok(settings.includes("activeProfile.id !== 'user_1'"));
  assert.ok(settings.includes("activeProfile.id !== 'user_2'"));
  // Settings now uploads through the encrypting path, which itself falls back
  // to uploadImageToCloudinary when no master key is configured. Either name
  // satisfies the thing this test actually cares about: that an upload is
  // offered here at all.
  assert.ok(
    settings.includes('uploadEncryptedImage') || settings.includes('uploadImageToCloudinary')
  );
});

test('Navbar shows the couple photo top-left when set', () => {
  const navbar = read('src', 'components', 'layout', 'AppNavbar.tsx');
  assert.ok(navbar.includes('data.couple.photoUrl'));
});

// ==============================================================================
// TEST SUITE: new-update branch fixes — empty-vs-failed, logout clears cache,
// no dead-weight profiles upsert, photo-save failures are surfaced
// ==============================================================================

test('Fix: a genuinely empty fetch result is trusted, not confused with a failed fetch', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  // The old bug: `list.length > 0 ? list : prev.list` treats "deleted your
  // last item" the same as "the fetch failed" and silently undoes deletes.
  assert.ok(!/events\.length > 0 \? events : prev\.events/.test(ctx));
  assert.ok(!/letters\.length > 0 \? letters : prev\.letters/.test(ctx));
  assert.ok(!/bucketList\.length > 0 \? bucketList : prev\.bucketList/.test(ctx));
  // The fix distinguishes null (fetch rejected) from a real array (fetch ok).
  assert.ok(ctx.includes('events ?? prev.events'));
  assert.ok(ctx.includes('letters ?? prev.letters'));
  assert.ok(ctx.includes('bucketList ?? prev.bucketList'));
});

test('Fix: logout clears every cached couple space from localStorage', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  const logoutFn = ctx.slice(ctx.indexOf('const logout = async'), ctx.indexOf('const regenerateCoupleCode ='));
  assert.ok(logoutFn.includes("key.startsWith('ourdiary_space_')"));
  assert.ok(logoutFn.includes('localStorage.removeItem(key)'));
});

test('Fix: a failed sub-resource fetch shows a toast, not just a console log', () => {
  const ctx = read('src', 'store', 'DiaryContext.tsx');
  assert.ok(ctx.includes('failedLabels.length > 0'));
  assert.ok(/showToast\(\s*`Couldn't load your/.test(ctx));
});

test('Fix: createMemoryRemote has no pointless profiles upsert (no INSERT RLS policy exists for it)', () => {
  const src = read('src', 'lib', 'supabase', 'memories.ts');
  assert.ok(!/from\('profiles'\)\s*\n?\s*\.upsert/.test(src));
});

test('Fix: a photo-save failure during memory creation is surfaced, not silently dropped', () => {
  const sync = read('src', 'lib', 'supabase', 'memories.ts');
  assert.ok(sync.includes('savedPhotos'));
  assert.ok(sync.includes("Memory saved, but its photos failed to save"));

  const ctx = read('src', 'store', 'DiaryContext.tsx');
  assert.ok(ctx.includes('expectedPhotoCount'));
  assert.ok(ctx.includes("couldn't be saved to the server"));
});

test('Security: the auth session is refreshed server-side on every request', () => {
  const proxy = read('src', 'proxy.ts');
  // Next 16 renamed the `middleware` convention to `proxy`.
  assert.ok(proxy.includes('export async function proxy'));
  assert.ok(proxy.includes('createServerClient'));
  // getUser() is what performs the refresh; without it the file does nothing.
  assert.ok(proxy.includes('supabase.auth.getUser()'));
});

test('Security: the proxy returns the response carrying the refreshed cookies', () => {
  const proxy = read('src', 'proxy.ts');
  // Returning a freshly built NextResponse would drop the Set-Cookie headers
  // and the session would quietly stop refreshing.
  const lastReturn = proxy.lastIndexOf('return response;');
  const setAll = proxy.indexOf('setAll(cookiesToSet)');
  assert.ok(setAll > -1 && lastReturn > setAll);
  assert.ok(proxy.includes('response.cookies.set(name, value, options)'));
});

test('Security: the proxy skips static assets rather than hitting Supabase per image', () => {
  const proxy = read('src', 'proxy.ts');
  assert.ok(proxy.includes('export const config'));
  assert.ok(proxy.includes('matcher'));
  assert.ok(proxy.includes('_next/static'));
});

test('Security: the proxy is inert in demo mode', () => {
  const proxy = read('src', 'proxy.ts');
  // No Supabase configured means no session to refresh — and no credentials
  // to build a client with.
  assert.ok(proxy.includes('isSupabaseConfigured'));
});
