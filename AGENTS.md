# Trip Expenser — project notes (read this first, every session)

> **For future AI agents:** This file is the user's persistent memory across
> sessions. Read it before changing anything. At the **end of every session
> where you change code/config**, append a dated entry to "Session log" below
> (what changed + how it was verified) and update any section that is no
> longer true. Keep entries short. **Never paste secrets** (`.env` values,
> keys, tokens) into this file — the Supabase anon key is public-by-design,
> but there is still no reason to copy it here; just note that it is set.
>
> **For the user:** To keep this memory alive, always open this project folder
> (`/home/shrinivas/Trip Expenser`) in your coding tool, and tell the agent to
> update these notes when work is done. Committing the repo (see Git warning)
> protects everything, including this file.

_Last updated: 2026-12-12 (initial audit + iOS setup; PAUSED same day — see resume block)._

## ⏸️ PAUSED 2026-12-12 — RESUME HERE (read this first)

User paused work ("will resume from here on other day"). Sections below
are the full record; this block is the current pointer.

- **DONE:** Expo login (`shrinivasnarhare`), EAS project
  `@shrinivasnarhare/trip-expenser` (projectId in app.json), Supabase
  secrets ×2 created + verified via `secret:list` (values never recorded
  here), iOS prep in app.json/eas.json/expo-dev-client.
- **BLOCKED for EAS .ipa install:** user's own Apple ID creation failed
  (exact error unknown — **ask the user what error Apple showed**).
  Friend's iPhone is available and friend has a free Apple ID, but it is
  not enrolled in the paid Apple Developer Program; `device:create` failed
  with "not a registered Apple developer" (2026-12-13). EAS cloud device
  builds require an enrolled paid account. Free-signed physical install
  would require a local Mac/Xcode development build instead.
- **iOS simulator build FINISHED ✔:** submitted + completed 2026-12-12
  ("Build finished"), build id
  `851597cd-8f74-43f5-9561-c7a42ccdcd17`, URL
  https://expo.dev/accounts/shrinivasnarhare/projects/trip-expenser/builds/851597cd-8f74-43f5-9561-c7a42ccdcd17
  (artifact downloadable from that page; simulator .app runs only in the
  iOS Simulator on a Mac). Local log was `/tmp/opencode/eas-sim-build.log`
  (may not survive a reboot).
- **ON RESUME, in order:**
  1. Simulator build already finished successfully (see above) — no
     recheck needed unless downloading the artifact (`CI=1 npx eas-cli
     build:list -p ios` from the project dir, or open the URL above). If a
     FUTURE build fails: open its logs, fix, resubmit
     `npx eas-cli build -p ios --profile preview-simulator --non-interactive`.
  2. ~~Verify Supabase env reached the build~~ DONE 2026-12-13:
     `eas env:list <env>` shows both EXPO_PUBLIC_SUPABASE_* as secret env
     vars in preview + development + production (the build-log warning was
     only about Plain-text/Sensitive visibility; secret vars are injected
     on builders). Still sanity-check share codes when the app first runs.
  3. ~~Ask user: Apple ID error? Borrowed iPhone?~~ DONE 2026-12-13:
     friend's iPhone available; user chose Expo Go test over signed .ipa
     (own Apple ID still missing). Agent started Metro in background
     (`npm start`, log `/tmp/opencode/expo-devserver.log`,
     exp://192.168.1.6:8081). RESULT 2026-12-13: **PASSED** — user
     confirmed the app works in Expo Go on the friend's iPhone; Metro log
     shows `iOS Bundled 7532ms (879 modules)` (repeated non-blocking
     warning that Expo Go isn't signed in as shrinivasnarhare). Share-code
     sync sanity check still to confirm with user. If LAN had failed:
     restart with `npx expo start --tunnel`. Apple ID exact error still
     unknown — ask anytime.
  4. Signed EAS install requires an **enrolled paid Apple Developer
     Program account** (user's own or an authorized teammate's/friend's
     enrolled account) + an iPhone: `device:create` → signed build →
     install. Prefer `--profile preview` for a standalone .ipa (works
     without laptop); `--profile development` only for live-reload dev
     (IOS_SETUP.md Option B). A free Apple ID is not enough for EAS cloud
     device builds (verified 2026-12-13). The free-signed alternative is
     a local Mac/Xcode development build to a connected iPhone (Personal
     Team limits/expiry apply); Expo Go remains the no-enrollment test
     route.
  5. Pre-App-Store fix queued: add
     `ios.infoPlist.ITSAppUsesNonExemptEncryption: false` to app.json
     (build log warns it is missing; only affects App Store Connect).
  6. Still pending since first audit: **initial git commit** (repo had
     ZERO commits at pause) — ask user to approve.
- **Reminders:** use `npx eas-cli` (global npm install fails EACCES on
  this machine); quote the project path (contains a space); NEVER ask
  for or record passwords, 2FA codes, or secret values.

## What this app is

"Trip Expenser" — split group-trip expenses between friends: multiple trips,
members, expenses with multiple payers and equal/exact/shares splits,
refundable deposits (e.g. scooty rental), an Excel-sheet (matrix) view,
settlement suggestions + recorded settle-up transfers, and optional live
sync between phones via a short Trip Code (no accounts/login).

## Stack (from package.json — trust the file over this summary)

- Expo SDK ~58, React Native 0.88.2, React 19.3.0, TypeScript ~6.0.3
- `expo-dev-client` ~58.0.23 (added 2026-12-12 for EAS dev builds)
- `@supabase/supabase-js` ^2.120, `@react-native-async-storage/async-storage` 2.2.0
- `react-native-safe-area-context`, `@expo/vector-icons`, `expo-clipboard`, `expo-status-bar`
- Tests: Node's built-in test runner via `tsx --test src/**/*.test.ts` (`npm test`)
- Entry: `index.ts` → `registerRootComponent(App)`; main UI/state lives in `App.tsx`

## Architecture / file map

- `App.tsx` (~880 lines) — shell, state (`trips`, `activeTripId`, tabs:
  expenses / sheet / settle), persistence, Supabase sync glue, modals wiring.
  Key internal refs: `lastSyncedJsonRef`, `dirtyTripIdsRef` (last-write-wins).
- `src/types/trip.ts` — `Trip`, `Expense` (payers[], splitMode
  equal|exact|shares, optional `deposit`), `SettlementTransfer`, balances.
- `src/utils/settlement.ts` — `computeTripBalances`, `computeSuggestedTransfers`,
  `computeTripTotal`, `computeExpenseSplits`, category summaries, CSV/summary export.
- `src/utils/math.ts` — money in cents (`toCents`/`fromCents`), amount-expression
  evaluator (`"443+200+200"`), `formatMoney`.
- `src/storage/tripStorage.ts` — AsyncStorage keys `@trip_expenser/trips_v1`,
  `@trip_expenser/active_trip_id_v1`; seeds a Goa reference trip when empty.
- `src/storage/identityStorage.ts` — per-device "which member am I" map
  (`@trip_expenser/my_member_ids_v1`). Local-only, NEVER synced; shown as "You".
- `src/config/supabase.ts` — opt-in sync: no env keys ⇒ app runs fully local-only.
- `src/sync/tripSync.ts` — one Supabase row per trip (`data` JSONB = whole Trip),
  push/fetch-by-code/fetch-by-id/delete, Realtime subscription per trip.
- `src/sync/tripCode.ts` — short share codes like `GOA-K7P2QX` (treated as password).
- `src/data/goaTripSeed.ts` — seed/restore demo Goa trip.
- `src/constants/categories.ts` — 6 categories (stay/food/transport/activity/
  tickets/other) + `MEMBER_COLORS` (10 colors).
- `src/components/` — `ExpensesTab`, `MatrixTab` (Excel Sheet), `SettleUpTab`,
  `AddExpenseModal`, `MembersModal`, `TripSwitcherModal`.

## Sync semantics (v1 — do not break casually)

- AsyncStorage is the offline cache; Supabase (when configured) is shared truth.
- Coded trips carry `shareCode` + `updatedAt`; every save stamps `updatedAt`
  and pushes (last-write-wins, no per-expense merge). Uncoded trips stay local.
- Realtime: newer remote wins, except dirty (unsynced local) trips win locally.
- Trip Code = credential: anyone with the code can view AND edit that trip.
- `supabase/schema.sql` + `SUPABASE_SETUP.md` describe the one-time DB setup
  (`public.trips` table, anon RLS policies, Realtime publication).
- `.env` EXISTS on this machine with both `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_ANON_KEY` set (verified 2026-12-12, values not recorded
  here). `.env` is gitignored. Copy `.env.example` to recreate it.
  **Cloud/EAS builds do not automatically get local `.env`** — add the two
  values as EAS secrets before EAS builds (see IOS_SETUP.md).

## How to run / verify

```bash
npm start            # Expo dev server (scan QR with Expo Go or dev build)
npm run start:dev    # same, for a dev-client build (--dev-client)
npm run android      # needs Android setup (local android/ folder exists)
npm test             # unit tests (10 passing at last check)
npx tsc --noEmit     # typecheck (clean at last check)
```

- Dev machine is **Linux — iOS cannot be built/run locally** (no Xcode/simulator;
  `npm run ios` / `expo run:ios` needs a Mac). iOS builds go through EAS cloud.
- Node 22, npm 9 on this machine.
- ⚠️ `npm install -g` FAILS on this machine with `EACCES` (global prefix
  `/usr/local/lib/node_modules` not user-writable; hit 2026-12-12 during
  EAS setup). Do NOT use `sudo npm install -g`. Use `npx eas-cli ...`
  instead (verified working), or a user prefix (`~/.npm-global`).

## Git state — WARNING (as of 2026-12-12)

- Repo has **zero commits** on branch `master`; most files are staged/untracked.
- `android/` and `ios/` are gitignored (generated native folders, standard for
  Expo managed workflow) — `android/` exists locally from a previous build.
- **Recommended next step: make an initial commit** so work (incl. this file)
  is protected. Not done yet — waiting for user go-ahead.

## iOS status (set up 2026-12-12 — config done, build NOT run yet)

- `app.json`: `ios.bundleIdentifier = "com.tripexpenser.app"` (same as Android
  package), `scheme = "trip-expenser"`, `supportsTablet = false` (phone-only;
  avoids App Store iPad-screenshot requirement), icon `assets/icon.png` is
  1024×1024 RGB (iOS-safe, no alpha). No Android-only APIs in `src/` (only
  `Platform.OS === 'ios'` keyboard handling in AddExpenseModal — already correct).
- `eas.json`: profiles `development` (dev-client, internal), `preview`
  (internal device build), `preview-simulator` (simulator-only — cannot install
  on a physical iPhone), `production` (autoIncrement). No `submit` config yet
  (needs App Store Connect app + paid Apple Developer Program).
- `expo-dev-client` installed; `npm run start:dev` script added.
- **Expo login + EAS project DONE (2026-12-12):** `eas whoami` verified
  logged in as `shrinivasnarhare` (personal account; a `...-team` account
  also exists — don't record emails/secrets here). `eas init` created
  `@shrinivasnarhare/trip-expenser`; `extra.eas.projectId` + `owner` now in
  app.json (verified by reading file). Remaining (IOS_SETUP.md
  Option B): `secret:create` ×2 DONE (both verified in `secret:list`;
  values never recorded). Next was `device:create` but BLOCKED
  2026-12-12: user has NO iPhone and NO Apple ID (CLI waits at
  `Apple ID:` prompt; advised Ctrl+C). Physical-device builds need an
  Apple ID (free OK) + a physical iPhone. Alternatives needing neither:
  `--profile preview-simulator` EAS build (no Apple credentials; runs only
  on a Mac simulator), Expo Go (Option A) on any borrowed iPhone, creating
  a free Apple ID for later, or TestFlight via paid Developer Program.
  USER CHOICE 2026-12-12 was: create free Apple ID first — FAILED same day
  (user: "i am not able to create apple id"; exact error not specified).
  Current path: EAS `--profile preview-simulator` build (needs no Apple
  credentials, started 2026-12-12, result pending — runs only on a Mac
  simulator) + Expo Go (Option A) whenever any borrowed iPhone is
  available. Physical-device install/TestFlight remain blocked until an
  Apple Account exists via any route + (for device installs) an iPhone.
- Fastest iPhone test needs NO account/build: install **Expo Go** on the iPhone,
  run `npm start`, scan the QR code (phone and laptop on same Wi-Fi).
- No `ios/` folder committed/generated — EAS/prebuild generates it in the cloud;
  that is intended (see .gitignore). Splash screen not configured yet (optional
  polish via `expo-splash-screen` plugin — not installed).
- Full user steps: see `IOS_SETUP.md`.

## Known limits / possible next steps (not yet requested)

- No per-expense merge/conflict resolution; no Supabase Auth (Trip Code only).
- No background sync; pushes retry on next save/launch.
- App Store submission needs: paid Apple Developer Program, App Store Connect
  app record, `submit.production.ios.ascAppId` in eas.json, then `eas submit`.
- iOS splash screen + possible deep-link "join by link" using the scheme.

## Session log (append newest at bottom; keep to a few lines each)

### 2026-12-12 — Initial audit + persistent notes + iOS configuration
- Audited full project (Expo SDK 58 RN app; Android built previously; Supabase
  `.env` present; no commits yet). Verified: `npm test` 10/10 pass, `tsc` clean,
  `expo config` valid, eas-cli 28.x runnable via npx, not logged into EAS.
- Created this `AGENTS.md` (persistent agent memory) at user request.
- iOS prep (code-side, done): app.json (`scheme`, `supportsTablet=false`),
  installed `expo-dev-client`, added `eas.json` profiles + `start:dev` script,
  wrote `IOS_SETUP.md`. Actual iOS build/install still pending user login
  (Expo account + Apple sign-in during EAS build; paid Apple Developer
  Program only needed for TestFlight/App Store).

### 2026-12-12 — Option B detailed steps documented (no code change)
- User asked for detailed Option B (EAS dev build) steps. Verified against
  installed eas-cli 28.x help: `secret:create`, `device:create`, `init`,
  `build` flags current; `env:create` is deprecated (avoid). Key ordering:
  `eas init` (link project) BEFORE `secret:create`; device registration can
  be done via `eas device:create` or prompted during first build.
- Expanded Option B in `IOS_SETUP.md` into 9 numbered steps (login → init →
  secrets → device → build → install → dev loop → sanity check → optional
  preview build) plus rebuild-vs-reload guidance. Build itself still
  pending user running the steps.

### 2026-12-12 — EAS CLI global install blocked (EACCES) → use npx
- User ran Option B Step 1 `npm install -g eas-cli` → failed: `EACCES:
  permission denied, mkdir '/usr/local/lib/node_modules'` (system Node,
  global prefix not user-writable). Explained: global install is optional;
  use `npx eas-cli ...` for all commands (already verified working), or a
  user npm prefix `~/.npm-global`. Advised against `sudo npm install -g`.
- Recorded gotcha in AGENTS.md runbook + a note in IOS_SETUP.md Step 1.
  User's next action: `npx eas-cli login` (Step 2).

### 2026-12-12 — EAS login started, awaiting browser completion
- User ran `npx eas-cli login`; terminal shows "Waiting for browser
  login..." with an expo.dev/login URL (screenshot confirmed). Browser
  step is user's to complete (log in / create free Expo account, approve
  redirect back to localhost callback). After success: `eas whoami` →
  `eas init` → secrets → build (IOS_SETUP.md Option B steps 3–7). Login
  NOT yet confirmed complete at time of writing.

### 2026-12-12 — Login attempt 1 diverted to Expo onboarding (still not logged in)
- Browser landed on expo.dev generic new-user onboarding ("Get your
  project started" / create-expo-app promo) instead of redirecting to the
  eas-cli localhost callback. Verified via shell: `eas whoami` →
  "Not logged in". Terminal presumably still waiting.
- Recovery given: ignore that page (do NOT run its create-expo-app
  command — project already exists); Ctrl+C the waiting login, rerun
  `npx eas-cli login`, open link via Ctrl+click this time. Browser is now
  authenticated to Expo, so flow should redirect straight back.

### 2026-12-12 — Expo login CONFIRMED (Option B Step 2 done)
- Screenshot + verified `eas whoami`: logged in as `shrinivasnarhare`
  (accounts: personal + team, both Owner). Correction to previous entry:
  the FIRST login did complete ("Logged in" in terminal) around/after the
  onboarding screenshot — the agent's interim whoami check raced ahead of
  the redirect. User unnecessarily reran `eas login` and hit the
  "already logged in / Do you want to continue?" prompt; advised Ctrl+C
  (leaves the valid session untouched) rather than Y (pointless re-login).
- Next user steps: `eas init` (create project, writes projectId to
  app.json) → `secret:create` for both EXPO_PUBLIC_SUPABASE_* values →
  optional `eas device:create` → `eas build -p ios --profile development`.

### 2026-12-12 — EAS project created; secrets in progress (Option B steps 3–4)
- `eas init` succeeded: created `@shrinivasnarhare/trip-expenser`
  (https://expo.dev/accounts/shrinivasnarhare/projects/trip-expenser),
  linked project, set project icon from app config. Verified in app.json:
  `extra.eas.projectId` present + `owner: shrinivasnarhare`.
- User immediately ran `secret:create --name EXPO_PUBLIC_SUPABASE_URL`;
  CLI prints "deprecated, use eas env:create instead" but still works —
  prompted `Select secret type › string`, now waiting at `Secret value:`
  prompt. Advised: paste URL value from local .env + Enter (input may be
  masked), then repeat for EXPO_PUBLIC_SUPABASE_ANON_KEY, verify via
  `secret:list`. Values themselves never recorded here.

### 2026-12-12 — Secrets DONE; device:create blocked (no iPhone / no Apple ID)
- Verified via `eas secret:list`: both EXPO_PUBLIC_SUPABASE_URL and
  EXPO_PUBLIC_SUPABASE_ANON_KEY exist, project scope, STRING type
  (created 22:25–22:26). Option B steps 2–4 complete.
- User ran `device:create`; CLI asked to log in to Apple Developer account
  and waits at `? Apple ID:` prompt. User replied: "i dont have iphone
  and apple id". Advised Ctrl+C (nothing registered yet). Explained Apple
  signing requirement + alternatives (preview-simulator build, Expo Go on
  borrowed iPhone, free Apple ID creation, paid TestFlight) — added a
  "No iPhone and/or no Apple ID yet?" note to IOS_SETUP.md. Awaiting
  user's choice of path; no build started yet.

### 2026-12-12 — User chose: create free Apple ID first
- Asked user to pick a path (simulator build / borrowed iPhone Expo Go /
  free Apple ID / paid TestFlight). User chose **create free Apple ID**.
- Verified current flow via web search incl. Apple Support: web signup at
  account.apple.com works without Apple hardware, email-based, no credit
  card required; verify email + phone codes. Gave steps in chat (cancel
  device:create with Ctrl+C first) and saved them in IOS_SETUP.md.
  Warned: never share password/2FA codes with agent or anyone; EAS Apple
  sign-in happens only in Apple's browser pages. Apple ID alone still
  doesn't install anything — physical iPhone needed later (or Expo Go /
  TestFlight routes). Completion pending user confirmation.

### 2026-12-12 — Apple ID creation failed; switched to no-Apple-ID path
- User reported "i am not able to create apple id" (exact error
  unspecified; message sent twice) and asked for another option.
- Action taken: agent started EAS cloud build in background shell
  (`eas build -p ios --profile preview-simulator --non-interactive`,
  log tee'd to `/tmp/opencode/eas-sim-build.log`). Simulator builds need
  no Apple credentials and no iPhone; artifact runs only in iOS Simulator
  on a Mac. Result pending at time of writing — record build URL/status
  here when harness reports completion.
- Other no-Apple-ID alternative: Expo Go (Option A) on any borrowed
  iPhone. Physical install + TestFlight still require an Apple Account
  eventually (paid Developer Program enrolment also needs one). If user
  shares the exact signup error later, troubleshoot then (email/phone
  already linked, region/DOB, "cannot be created at this time" → retry
  later / different network / create on a borrowed iPhone instead).

### 2026-12-12 — PAUSED at user's request ("resume on other day")
- Checked simulator build log once: project uploaded + fingerprint
  computed; build `851597cd-8f74-43f5-9561-c7a42ccdcd17` submitted and
  "Waiting for build to complete" at pause. Warnings noted for resume:
  preview-environment env-var visibility, missing
  ITSAppUsesNonExemptEncryption (App Store only), appVersionSource unset.
- Added "PAUSED — RESUME HERE" block at top of this file with ordered
  resume steps (check build via `build:list`, verify env injection, ask
  Apple ID error + borrowed-iPhone availability, then device build or
  Expo Go; initial git commit still pending user approval). No further
  work until user resumes.

### 2026-12-12 — Simulator build FINISHED successfully (reported after pause)
- Background EAS build completed: "Build finished" for build
  `851597cd-8f74-43f5-9561-c7a42ccdcd17`
  (https://expo.dev/accounts/shrinivasnarhare/projects/trip-expenser/builds/851597cd-8f74-43f5-9561-c7a42ccdcd17).
  First successful iOS build of this app — no Apple credentials needed.
- Updated the PAUSED/RESUME block above (build running → finished).
  Still unverified (needs the app actually run in a simulator):
  whether EXPO_PUBLIC_SUPABASE_* secrets were injected into this
  preview-environment build (log warning) — check share codes on first
  run; see resume step 2. User remains paused; no new work started.

### 2026-12-13 — Resumed: friend's iPhone available; Expo Go test chosen
- User resumed and has a friend's iPhone; asked to "build ios apk".
  Explained iOS has no APK: Expo Go test vs signed .ipa install (latter
  needs friend to sign in EAS build with their Apple ID + register
  device; free-profile expiry caveat). User chose **Expo Go test now**.
- Verified before test: `build:list` confirms simulator build finished
  (artifact tar.gz URL exists); `env:list` shows both
  EXPO_PUBLIC_SUPABASE_* secret vars in preview/development/production
  (resume step 2 closed).
- Agent started Metro dev server in background shell (`npm start`,
  log `/tmp/opencode/expo-devserver.log`); laptop LAN IP 192.168.1.6 →
  expected URL exp://192.168.1.6:8081 (server was still starting at last
  read). Awaiting user's scan/test result; tunnel fallback if LAN fails.
  Signed-.ipa path remains available afterwards if user wants it.

### 2026-12-13 — Expo Go test on friend's iPhone PASSED
- User connected friend's iPhone (Expo Go, manual URL
  exp://192.168.1.6:8081) and confirmed: "its working in expo go on
  iphone". Metro log: `iOS Bundled 7532ms index.ts (879 modules)` plus
  repeated (non-blocking) warning that Expo Go isn't signed in as
  `shrinivasnarhare` — do NOT ask user to share Expo credentials to
  silence it; manual-URL opening worked regardless.
- First successful run of Trip Expenser on a real iPhone. Still to
  confirm with user: share-code/sync sanity check (create trip → code
  appears; join Android trip by code). Dev server still running in
  background shell at time of writing (stop when user done testing).
  Next optional step if user wants a standalone install on that iPhone:
  signed .ipa preview build (friend signs in with their Apple ID during
  EAS build + registers device) — not started, awaiting user decision.

### 2026-12-13 — User confirmed iPhone checks; dev server stopped; next steps given
- User: "yeah i checked and its working now what is the next steps" —
  interpreted as the Expo Go sanity checks (incl. share-code/sync) passed;
  wording didn't separately reconfirm sync details, so don't over-claim.
- Agent stopped the background Metro server (kill npm PID, then fuser on
  8081; port confirmed free; harness exit SIGTERM as expected). Restart
  anytime with `npm start` in the project dir.
- Gave user prioritised next steps: (1) while friend+iPhone still
  available — signed standalone .ipa via `device:create` + `--profile
  preview` build, friend signs in with their Apple ID in Apple's browser
  flow only (never share password/codes with agent), install + trust,
  test with laptop off; (2) Expo Go remains test-only fallback;
  (3) longer term own Apple Account (needs exact signup error) or paid
  Developer Program/TestFlight; (4) initial git commit still pending
  user approval. Awaiting user's pick on the signed install.

### 2026-12-13 — User chose signed .ipa install NOW (friend present)
- Asked next step (signed install / commit first / pause). User chose
  **signed .ipa install now** while friend + iPhone available.
- Guide given: user runs `npx eas-cli device:create` in OWN terminal
  (interactive Apple prompts can't run in agent shell). Expected prompts
  (from earlier attempt screenshot): confirm Expo account
  `shrinivasnarhare` → friend enters THEIR Apple ID + password + 2FA
  code (in terminal/Apple pages only — never share with agent, never
  screenshot those screens) → choose friend's Personal Team if asked →
  open registration link on iPhone Safari → install profile → device
  registered. Then `eas build -p ios --profile preview` (standalone .ipa,
  friend Apple sign-in again for EAS-managed credentials), install via
  expo.dev link, trust developer, verify standalone. Awaiting user's
  device:create completion screenshot (success lines only).

### 2026-12-13 — device:create blocked: friend's Apple ID is not enrolled
- User ran `device:create` with friend present and reported error to the
  effect of "i am not a registered apple developer". Friend apparently has
  a free Apple ID (account exists) but no paid Apple Developer Program
  enrollment/team.
- Verified via Expo docs/search: EAS cloud device/internal `.ipa` builds
  require an enrolled paid Apple Developer account for certificates and
  provisioning profiles; a free Apple ID/Personal Team is insufficient for
  EAS cloud. Expo Go needs no enrollment and already passed. A free-signed
  physical-iPhone development build is possible only locally on a Mac with
  Xcode (Personal Team limits/expiry), e.g. build/run from a Mac checkout
  to the connected iPhone.
- Corrected IOS_SETUP.md Option B/notes/troubleshooting and resume block:
  removed earlier implication that free personal signing unblocks EAS
  cloud device builds. Options now: continue Expo Go; use a borrowed Mac
  for local free-signed dev build; or enroll user/friend in paid Apple
  Developer Program ($99/year) then retry `device:create` + `--profile
  preview`. No credentials/codes were shared with agent.

### 2026-12-13 — User chose GitHub Actions route; workflow prepared (not pushed)
- After free-.ipa options, user chose **GitHub Actions route** (unsigned
  CI build + sideload resign) over Mac/Expo-Go-only.
- Created `.github/workflows/build-ios-unsigned.yml`: manual trigger,
  macos-latest, Node 22, `npm ci`, `expo prebuild --platform ios`,
  auto-detect scheme, unsigned Release archive
  (`CODE_SIGNING_ALLOWED=NO`), zips `Payload/` .ipa, uploads 7-day
  artifact. Supabase env read from GitHub Actions secrets at build time.
  YAML validated locally (name/trigger/runner/6 steps parsed OK).
- Environment check: no git remote yet, repo still zero commits;
  `gh` CLI present + authenticated to github.com (account
  `shrinivasnarhare5`, scopes include repo/workflow — token not recorded).
  NOTHING pushed: publishing needs user's explicit visibility decision
  (public = free standard macOS CI but code visible; private = metered
  macOS minutes) + initial-commit approval. Detailed steps added to
  IOS_SETUP.md (push → add 2 Actions secrets from local .env by user →
  run workflow → download .ipa → SideStore/AltStore sign with free Apple
  ID, 7-day refresh). Awaiting user's public/private + push decision.

### 2026-12-13 — User chose Continue Expo Go; dev server restarted
- Offered routes after enrollment error (continue Expo Go / borrowed Mac
  local free-signed build / paid Developer Program enrollment). User chose
  **Continue Expo Go**; signed .ipa install deferred until a Mac is
  available or an enrolled paid account exists.
- Agent restarted Metro in background (`npm start`, new log
  `/tmp/opencode/expo-devserver.log`, previous LAN URL
  exp://192.168.1.6:8081; port had been confirmed free). Friend's iPhone
  can reconnect/reload via Expo Go while this server runs on same Wi-Fi.
  Stop it when testing ends. No new build started.

### 2026-12-13 — User confirmed tested; asked for free .ipa options
- User: "yeah i have tested the ipa, is there any other option that i can
  build ipa for freee" — interpreted as Expo Go app test confirmed (no
  signed .ipa was ever built/installed; EAS device signing still blocked).
- Agent stopped the restarted Metro server (SIGTERM expected, port 8081
  confirmed free again).
- Verified free-.ipa routes via web search: (1) Expo Go (working, not an
  .ipa); (2) local Mac/Xcode free Personal Team dev build to connected
  iPhone (7-day profiles, max 3 sideloaded apps/device); (3) GitHub
  Actions macOS unsigned .ipa (`CODE_SIGNING_ALLOWED=NO`, Payload zip) +
  on-device/computer sideload resign via SideStore/AltStore/Sideloadly
  with a free Apple ID (same 7-day/3-app limits; initial AltServer setup
  needs a computer) — standard macOS runners free/unlimited on public
  repos, metered/pricey on private repos (only a few hundred included
  macOS minutes/month on free plans; sources differ on exact accounting,
  so check current allowance before committing to it). Paid enrollment
  remains the only clean EAS/TestFlight route. Added summary to
  IOS_SETUP.md troubleshooting. Awaiting user's resource choice (Mac
  access? public repo/CI setup? stay Expo Go?). No build started.
