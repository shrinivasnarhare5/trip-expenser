# Get Trip Expenser onto an iPhone

Your code is already iOS-ready (same Expo/React Native codebase as Android —
nothing was rewritten). This machine runs **Linux, which cannot build iOS
apps locally** (that needs a Mac with Xcode), so iOS builds run in Expo's
cloud (EAS Build) — you're already set up for that (`eas.json` is created,
`expo-dev-client` is installed). Pick ONE path below:

## Option A — Try it on your iPhone in 2 minutes (free, no build, no Apple account)

1. Install **Expo Go** from the App Store on the iPhone.
2. On this laptop (iPhone and laptop on the **same Wi-Fi**):
   ```bash
   npm start
   ```
3. Scan the QR code with the iPhone camera (or inside Expo Go).
4. The app opens in Expo Go. Same Supabase Trip Codes work — trips created on
   Android will sync to the iPhone.

If Expo Go complains the SDK is unsupported, use Option B instead.

## Option B — Install a real app on your iPhone via EAS (detailed steps)

Installs a development build of Trip Expenser on your own iPhone, built in
Expo's cloud (this laptop runs Linux and cannot build iOS apps locally).
You need: a free Expo account, an **enrolled paid Apple Developer Program
account** (your own, or an authorized teammate's) for Apple sign-in and
signing credentials, your iPhone, and ~30 minutes mostly spent waiting for
the cloud build. A free Apple ID alone is **not** enough for EAS cloud
device builds: on 2026-12-13 `device:create` with a free account failed
with a "not a registered Apple developer" error. Free Personal Team
signing for a physical iPhone is possible only with a local Mac/Xcode
development build (see Troubleshooting), not through EAS cloud.

> Always run EAS commands from the project folder, and quote the path
> because it contains a space:
> `cd "/home/shrinivas/Trip Expenser"`

### Step 1 — (Optional) install EAS CLI once

```bash
npm install -g eas-cli
```

> Note: **on this machine the global install fails** with
> `EACCES: permission denied, mkdir '/usr/local/lib/node_modules'`
> (tried 2026-12-12) — the global npm prefix is not writable by your user.
> Don't use `sudo` for this. Skip the global install entirely and prefix
> every command below with `npx ` (e.g. `npx eas-cli login`) — verified
> working on this machine. (Permanent alternative: `mkdir -p ~/.npm-global
> && npm config set prefix ~/.npm-global`, add
> `export PATH="$HOME/.npm-global/bin:$PATH"` to `~/.bashrc`, reopen the
> terminal, then install globally.)

Skipping this is fine — every command below also works with an `npx `
prefix, just slower (e.g. `npx eas-cli login`).

### Step 2 — Log in to Expo

```bash
eas login            # or: npx eas-cli login
```

A browser window opens: log in or create a free Expo account, then return
to the terminal — it should show `Logged in as <your-username>`. Verify with:

```bash
eas whoami
```

### Step 3 — Create/link the EAS project (one-time)

```bash
eas init
```

Answer **yes** to creating a new EAS project when prompted. This writes an
`extra.eas.projectId` into `app.json` — that change is expected; commit it
with your other work. (This must happen before Step 4: secrets attach to a
project.)

### Step 4 — Give the cloud builder your Supabase keys (one-time)

Your local `.env` is gitignored and is **not** uploaded to EAS builders, so
without this step the iPhone app will run local-only (no share codes, no
sync — and it looks identical in the UI). Open `.env` in your editor, copy
the two values, then:

```bash
eas secret:create --name EXPO_PUBLIC_SUPABASE_URL
eas secret:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY
```

Run them **without** `--value` so the CLI prompts you to paste each value
instead of typing it into shell history. (The anon key is a public client
key by design — safe to ship — but secrets keep it tidy.) To check later:
`eas secret:list`.

### Step 5 — (Optional but recommended) register your iPhone

```bash
eas device:create
```

It prints a URL — open it **on the iPhone in Safari**, install the profile
when asked, and name the device (e.g. `Shrinivas iPhone`). This registers
the phone's UDID so builds can be signed for it. If you skip this, the
first build (Step 6) will prompt you to register a device instead.

### Step 6 — Start the cloud build

```bash
eas build -p ios --profile development
```

Prompts you will see on first run, in order:

1. **Apple sign-in** — EAS opens appleid.apple.com in your browser. Log in
   with your Apple ID and approve the 2FA prompt on the iPhone. (EAS uses
   this only to create signing credentials, stored encrypted on Expo's
   servers; you can inspect them anytime with `eas credentials -p ios`.)
2. **"Generate new iOS credentials / use EAS managed credentials?"** → yes.
3. Sign in with the **paid, enrolled Apple Developer Program account** that
   owns the signing team. A free Apple ID / Personal Team is rejected for
   EAS cloud device builds ("not a registered Apple developer").
4. **Device registration** if you skipped Step 5 — follow the link on the
   iPhone, then continue.

The build itself runs on Expo's macOS cloud builders — typically
10–25 minutes. The terminal prints a dashboard URL (expo.dev) where you
can watch progress and close the terminal safely;
`eas build:list` shows it again later. The free Expo plan includes a
monthly allowance of build minutes — a first iOS build typically uses a
chunk of it, so don't spam rebuilds (see "when to rebuild" below).

### Step 7 — Install the app on your iPhone

When the build finishes, open the build page **on the iPhone in Safari**
(or scan its QR code with the camera app) and tap **Install**. The app
appears on your home screen as "Trip Expenser". If iOS blocks it with
"Untrusted Developer": **Settings → General → VPN & Device Management →
trust your Apple ID/developer entry**, then open the app.

### Step 8 — Connect the app to your laptop (development loop)

A development build contains no UI code itself — it loads the app live
from this laptop, so the server must be running when you open it:

```bash
npm run start:dev     # in "/home/shrinivas/Trip Expenser", laptop + iPhone on same Wi-Fi
```

Open **Trip Expenser** on the iPhone, then scan the QR code shown in the
terminal (in-app scanner) — or the app may discover the server on its own.
From now on, every code edit here reloads on the phone automatically.

**Sanity check:** create a trip. A share code (e.g. `GOA-XXXXXX`) should
appear in the trip switcher — that proves the Supabase keys were baked
into the build (Step 4). No share code ⇒ secrets missing ⇒ redo Step 4
and rebuild (Step 6); restarting the server will not fix it.

If the QR code won't connect (different networks, hotel/café Wi-Fi):
`npx expo start --dev-client --tunnel` and scan that QR instead.

### Step 9 — (Optional) standalone build that needs no laptop

```bash
eas build -p ios --profile preview
```

Same flow as above, but the finished app embeds the JS and works offline
without Metro — good for trying the app "for real" or showing friends.
Catch: **each** iPhone must be registered first (`eas device:create` on
that phone), then rebuild so the new UDID is included in the provisioning
profile.

### When you must rebuild vs. just reload

- **Just reload** (dev build + `npm run start:dev`): any JS/TS/UI change.
- **Rebuild** (`eas build ... --profile development`): installing a new
  native dependency, or changing `app.json` fields like icon, name,
  scheme, or bundle id. Env vars/secrets also only take effect on rebuild.

### Notes

- `--profile preview-simulator` builds only for the iOS Simulator on a Mac —
  it cannot be installed on a real iPhone.
- Switching between phone and simulator builds is just a different profile;
  nothing to uninstall.
- **No iPhone and/or no enrolled Apple Developer account yet?** EAS cloud
  physical-device builds (`development`/`preview` profiles,
  `device:create`) require sign-in to an enrolled paid Apple Developer
  Program account and a physical iPhone's UDID — Apple signing rules, not
  an EAS limitation. A free Apple ID by itself does not unblock EAS device
  builds (verified 2026-12-13: `device:create` fails with "not a
  registered Apple developer"). Without an enrolled account you can still:
  (a) run `eas build -p ios --profile preview-simulator` (needs no Apple
  credentials; the resulting app runs only in the iOS Simulator on a Mac,
  but proves the iOS build compiles); (b) test on *any* borrowed iPhone
  via Expo Go (Option A, no Apple ID needed from you); (c) with access to
  a Mac, do a local free-signed Xcode development build to a connected
  iPhone (see Troubleshooting); or (d) enrol in the paid Apple Developer
  Program ($99/year) under an Apple Account, then use EAS device builds
  and/or distribute via TestFlight (friends install from TestFlight — no
  per-device registration by you).
- **Creating a free Apple Account (Apple ID) without an Apple device**
  *(user's chosen path, 2026-12-12; verified against Apple Support)*:
  1. In this laptop's browser go to <https://account.apple.com> →
     **Create Your Apple Account**.
  2. Enter: an email address you control (Gmail etc. is fine — it becomes
     your Apple ID; must not already be linked to an Apple Account), a new
     unique password, your country/region, date of birth, and a phone
     number you can receive SMS on. No credit card is required on the web
     route. Optional Apple-Updates checkboxes can be left unticked.
  3. **Continue**, then enter the verification code sent to your email and
     the code sent by SMS to your phone.
  4. Confirm it works by signing in at account.apple.com. Keep the phone
     number handy: future EAS Apple sign-ins ask for a 2FA code (text
     message option when you have no trusted Apple device).
  5. **Never share your Apple password or verification codes with anyone,
     including any AI agent** — the EAS prompts happen in Apple's own
     browser pages.
  Caveat: creating the account alone does not install anything — a
  physical iPhone is still needed later for `device:create` + installing
  a build (or use Expo Go on a borrowed iPhone, or TestFlight later).

## Option C — TestFlight / App Store (later, needs paid Apple account)

1. Enrol in the **Apple Developer Program** ($99/year) at developer.apple.com.
2. Create the app record in App Store Connect (bundle id
   `com.tripexpenser.app` — already set in `app.json`).
3. Add `"submit": { "production": { "ios": { "ascAppId": "<id from App Store Connect>" } } }`
   to `eas.json`, then:
   ```bash
   npx eas-cli build -p ios --profile production
   npx eas-cli submit -p ios --profile production
   ```

## Troubleshooting

- **"Not logged in"** → run `npx eas-cli login` first (Option B, step 1).
- **Build succeeds but sync is empty on iPhone** → the Supabase env vars weren't
  available to the cloud build; redo Option B step 2, then rebuild. (Local-only
  mode looks identical in the UI — check a trip actually has a share code.)
- **QR won't load on iPhone** → same Wi-Fi, or use a tunnel: `npx expo start --tunnel`.
- **Cannot build on this laptop** → expected on Linux; EAS cloud is the path.
  On a Mac you could alternatively run `npm run ios` (Xcode required).
- **"Not a registered Apple developer" / no team associated** → the Apple
  account used is free/not enrolled. EAS cloud `.ipa` device/internal
  builds need a paid Apple Developer Program account. Your options are:
  continue with Expo Go for testing; enrol in the paid program and retry
  `device:create`; or, if a Mac is available, clone the project there,
  install Xcode + CocoaPods, connect/trust the iPhone, enable Developer
  Mode, sign in to Xcode with a free Apple ID (Personal Team), and run a
  local development build (e.g. `npx expo run:ios --device`). That local
  free-signed route is the exception: it is subject to Apple Personal Team
  limits/expiry and is not an EAS cloud build.
- **Can I build an `.ipa` for free?** There is no free EAS-cloud route to a
  signed device `.ipa` (verified 2026-12-13). Free routes that do exist:
  (1) **Expo Go** (already tested OK — not an `.ipa`, needs the dev server
  running); (2) **Mac + Xcode locally** — a free Apple ID (Personal Team)
  can sign a development build for a connected iPhone (Developer Mode on),
  but profiles expire in 7 days and only 3 sideloaded apps fit per device,
  so it must be rebuilt/refreshed weekly; (3) **CI-built unsigned `.ipa` +
  sideload resigning** — e.g. GitHub Actions macOS runners (standard
  runners are free/unlimited on *public* repos; private repos are metered
  and macOS minutes are expensive, roughly a few hundred included macOS
  minutes/month on free plans) can `expo prebuild` + `xcodebuild` an
  unsigned `.ipa` (`CODE_SIGNING_ALLOWED=NO`, zipped as `Payload/*.app`),
  which still cannot install until re-signed on/near the device with a free
  Apple ID via SideStore/AltStore/Sideloadly (same 7-day / 3-app limits;
  initial SideStore/AltStore setup needs a computer running AltServer).
  The clean no-refresh route remains the paid Apple Developer Program
  ($99/year) + EAS preview/TestFlight. Avoid random free-signing websites:
  never enter an Apple ID password into third-party signing services.

#### Build an unsigned `.ipa` with GitHub Actions (prepared 2026-12-13)

A ready-to-run workflow is included at
`.github/workflows/build-ios-unsigned.yml` (manual trigger; builds on a
GitHub macOS runner with `expo prebuild` + unsigned `xcodebuild`, zips
`Payload/*.app` into `trip-expenser-unsigned.ipa`, uploads it as a
7-day-retention artifact).

1. **Push this repo to GitHub.** The repo had zero commits when this was
   prepared, so an initial commit is needed first (`.env` is gitignored —
   verify it is never committed; never commit secret values). Visibility
   decides CI cost: **public** repo = standard macOS runners free/unlimited
   (but source code is visible to everyone); **private** repo = metered
   macOS minutes (only a few hundred included/month on free plans — check
   your current allowance). `gh` was already authenticated on the dev
   laptop when prepared (2026-12-13), so repo creation/push can be
   agent-assisted after you explicitly approve public vs private.
2. **Add Actions secrets** in the GitHub repo: Settings → Secrets and
   variables → Actions → *EXPO_PUBLIC_SUPABASE_URL* and
   *EXPO_PUBLIC_SUPABASE_ANON_KEY* (copy values from your local `.env`;
   never paste them in chat or commit them). Without them the `.ipa` runs
   local-only.
3. **Run it:** Actions tab → *Build unsigned iOS IPA* → Run workflow →
   wait ~10–25 min → download artifact `trip-expenser-unsigned-ipa` →
   unzip to get `trip-expenser-unsigned.ipa`.
4. **Sideload-sign + install** (allows a 7-day free signature): enable
   **Developer Mode** on the iPhone (Settings → Privacy & Security →
   Developer Mode, restart), then sign/install with
   [SideStore](https://altstore.io) (recommended; one-time computer setup
   with AltServer, then on-device refresh via its VPN), AltStore (refresh
   needs AltServer on the same Wi-Fi), or Sideloadly (computer each time).
   Free-account limits: 7-day expiry/refresh, max 3 sideloaded apps,
   10 App IDs/week. Follow the tool's official current docs for setup.
5. **Verify:** app launches standalone with no dev server; create a trip
   and confirm a share code appears (proves baked Supabase env). Diarise
   the refresh before day 7.
