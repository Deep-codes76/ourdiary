# OurDiary 💕

A private web app for exactly two people. It brings a shared diary, photo vault, time-capsule letters, chat, games, a calendar, a bucket list, long-distance tools and a small animated world into one place.

OurDiary runs in two modes: a zero-setup **demo mode** and a **connected cloud mode** backed by Supabase and Cloudinary.

---

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Operating modes](#operating-modes)
- [Quick start (demo mode)](#quick-start-demo-mode)
- [Connecting Supabase and Cloudinary](#connecting-supabase-and-cloudinary)
- [Security and privacy design](#security-and-privacy-design)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Known limitations](#known-limitations)

---

## Features

- **Diary:** memories with photos, mood, category, location, tags, reactions, voice notes, and shared or private notes.
- **Calendar, bucket list, countdowns, trips, budget, habits, gifts, date ideas.**
- **Period tracking** on the calendar: log start and end days, see the predicted next period. Both partners see it, and either can log it.
- **Letters:** time-capsule letters with an unlock date, drafts, and a wax-seal opening animation.
- **Toy train journey:** memories as stations along a winding path, as a little world or a 2D map.
- **Memory globe, photo ring and a little SVG world** with day and night, seasons, weather, two avatars and a pet.
- **Chat, presence, typing indicator, mood beacons, hugs, heartbeat pings, daily questions, notifications and web push.**
- **20 games:** Connect 4, Dots and Boxes, Hangman, Word Chain, Tic-Tac-Toe, Memory Match, a Wordle-style game, Truth or Dare, Would You Rather, 36 Questions, Two Truths, Story Tennis, Bingo, Doodle, and several games built from your own memories.
- **Long-distance tools:** time zones, distance counter, "good morning" handoff, morning mail, care packages.
- **Ten themes** (six immersive scenes), light, dark and system appearance, rose and peach palettes.
- **Data export and import** as JSON.

---

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS 4, theme tokens set through CSS variables |
| Database, auth, realtime | Supabase (PostgreSQL, Row Level Security, Realtime) via `@supabase/ssr` |
| Media | Cloudinary with server-signed uploads |
| Validation | Zod |
| Dates | date-fns |
| Animation and 3D | Motion, Three.js, React Three Fiber, drei, cobe |
| Encryption | Web Crypto API (AES-GCM) |
| Tests | Node's built-in test runner |

---

## Operating modes

| | Demo mode (default) | Connected cloud mode |
| --- | --- | --- |
| Setup | None | Supabase project, Cloudinary account, environment variables |
| Data | Seed data and browser storage, reset on refresh | Supabase PostgreSQL |
| Users | Simulated profile switcher (Alex and Maya) | Real accounts through Supabase Auth, invite-only |
| Photos | Local preview | Cloudinary, optionally encrypted in the browser |
| Sync between devices | None | Supabase Realtime |

The mode is chosen automatically by `src/lib/env.ts`: if the Supabase variables are missing or still placeholders, the app runs in demo mode.

---

## Quick start (demo mode)

```bash
npm install
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), go to `/login` and choose **Sign in as Alex** or **Sign in as Maya**.

To see private notes work: on a memory page, add a locked note as Alex, then switch to Maya. The note is not visible.

---

## Connecting Supabase and Cloudinary

### 1. Environment variables

```bash
cp .env.example .env.local
```

`.env.local` is git-ignored. Never commit it.

| Variable | Where it runs | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server | Supabase anon (publishable) key. Safe in the browser because Row Level Security protects the data |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Browser and server | Builds media URLs |
| `CLOUDINARY_API_KEY` | Server only | Signs uploads and deletes files |
| `CLOUDINARY_API_SECRET` | Server only | Signs uploads and deletes files |
| `OURDIARY_MASTER_KEY` | Server only | Optional. Enables photo and media encryption |
| `NEXT_PUBLIC_SITE_URL` | Both | Base URL for metadata and redirects |
| `ANTHROPIC_API_KEY` | Server only | Reserved for a planned AI date planner. Not used by any page yet |

Never prefix a secret with `NEXT_PUBLIC_`: that would bundle it into the browser code.

### 2. Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In **Project Settings → API**, copy the Project URL and the anon key into `.env.local`.
3. Open the **SQL Editor** and run **every file** in `supabase/migrations`, in filename order. There are 22 files. They build the tables, the Row Level Security policies, the SQL functions for joining a couple and for game moves, the encryption key table, notifications, and the later security fixes. Running only the first two is not enough.
4. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000` (or your production URL) and add `http://localhost:3000/**` as a redirect URL.
5. Both partners create their accounts through `/onboarding`: one creates the space and shares the 6-character invite code, the other joins with it.
6. Then turn **off** "Enable Signup" under **Authentication → Providers → Email**, so nobody else can create an account.

### 3. Cloudinary

1. Create a free account at [cloudinary.com](https://cloudinary.com).
2. Copy the cloud name, API key and API secret from the console dashboard into `.env.local`.

Uploads are server-signed: the browser asks `/api/media/sign-upload` for a short-lived signature scoped to the couple's own folder (`ourdiary/<coupleId>`), then uploads directly to Cloudinary. The API secret never reaches the browser.

### 4. Optional: media encryption

Generate a 32-byte master key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Set it as `OURDIARY_MASTER_KEY`. Keep a safe copy: if it is lost or changed, photos already uploaded cannot be decrypted. Leave it empty to upload in the clear.

`scripts/decrypt-photo.mjs` decrypts one stored photo outside the app, given the master key, the wrapped key from the `couple_keys` table and the photo URL. It is a recovery and verification tool.

---

## Security and privacy design

- **Row Level Security on every table.** The database, not the interface, decides what each user can read or write.
- **Private notes.** A locked note is never returned to the partner. If the author opts in, the partner can see that a locked note exists, but its content is masked by the `memory_notes_feed` view.
- **Two-person limit.** A trigger (`enforce_max_two_members`) rejects a third member. Joining goes through the `join_couple_by_code` function; there is no direct insert policy on `couple_members`.
- **Owner controls.** Only the creator can change the invite code or remove a partner. Removing a partner rotates the code.
- **Letters.** A recipient sees a letter only when it is not a draft and either opened or past its unlock time. A trigger lets the recipient change only the read marker.
- **Turn-safe games.** Moves go through the `apply_game_move` function, which rejects a move if it is not your turn or if the board changed since it was read.
- **Media encryption (optional).** Photos are compressed, then encrypted in the browser with AES-GCM using a per-couple data key. The data key is stored wrapped by the server master key, so a stolen database or storage backup is useless on its own. Cloudinary only receives ciphertext.
- **Server routes** check the session and couple membership before signing uploads, deleting files or releasing the data key. Deletion is limited to the caller's own couple folder.
- **Security headers** are set in `next.config.ts`: `X-Frame-Options`, `X-Content-Type-Options`, HSTS, a referrer policy and a permissions policy.
- **Session refresh.** `src/proxy.ts` refreshes the login cookie on every request.

---

## Project structure

```
src/app/                 Pages (42) and API routes (6)
src/components/          UI: layout, widgets, games, 3D, world, themes, live
src/store/               DiaryContext: the app-wide state and actions
src/hooks/               Reusable hooks (game sessions, realtime, trips, ...)
src/lib/supabase/        Database access, one file per area
src/lib/crypto/          AES-GCM envelope encryption and image compression
src/lib/cloudinary/      Signing, uploads, encrypted uploads
src/lib/features/        Pure feature logic with no framework imports
src/lib/world/           Rules for the little world
src/proxy.ts             Refreshes the Supabase session cookie
supabase/migrations/     22 SQL migrations
tests/                   59 test files
scripts/                 decrypt-photo.mjs, generate-theme-css.mjs
```

---

## Testing

```bash
npm test          # node --test "tests/**/*.test.mjs"
npm run lint
npm run build
```

The suite has 59 files and covers game rules, streaks, encryption, sync, themes, 3D layout maths, and the security rules. The security tests read the real migrations and route handlers and assert on their contents. They check the SQL text, so they confirm the rules are present, but they do not run the policies against a live database.

---

## Known limitations

- Encryption covers photos, videos and other media. Chat messages, letters and notes are stored as plain text, protected by access rules rather than encryption.
- The server releases the couple's data key to authenticated members, so encryption protects against a leaked database or storage bucket, not against someone who controls the running server.
- Small-feature data stored in `feature_state` (budget, trips and similar) is one JSON blob per key. If both partners edit the same blob at the same moment, the later write wins.
- Media is delivered through Cloudinary's default public delivery, and the upload-signing route has no rate limit.
- There are no automated browser end-to-end tests, and policies are not tested against a running Postgres.
