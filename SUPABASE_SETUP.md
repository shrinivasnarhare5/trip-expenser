# Supabase setup — real-time Trip Code sync

The app is already wired for sync. Until the keys below are added it runs
**local-only** (AsyncStorage), exactly as before. Adding them turns on:

- Every shared trip lives in Supabase and syncs across Android / iOS / Web
- Friends join with a short Trip Code (e.g. `GOA-K7P2QX`) — no accounts
- New expenses/edits/settlements appear live on other devices (Realtime)
- AsyncStorage remains the offline cache; edits made offline push on next save

## One-time setup (about 3 minutes, needs your Supabase account)

1. Go to <https://supabase.com> → **Start your project** → create a free project.
2. In the project, open **SQL Editor → New query**, paste the contents of
   [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
   This creates the `trips` table, row-level policies, and enables Realtime.
3. Open **Project Settings → API** and copy:
   - **Project URL** (e.g. `https://abcdefgh.supabase.co`)
   - **anon public** key
4. In the project root, create a file named `.env` (copy `.env.example`)
   and fill in both values:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...
   ```

5. Restart Expo so Metro picks up the env vars (they are baked in at
   bundle time): stop `expo start`, run it again. If you use the installed
   APK, rebuild it **after** adding `.env` — an old APK won't have the keys.

That's it. In the app: open the trip switcher → new trips get a share code
automatically; for older local trips tap **Enable Share Code**. Tap a code
to copy it and send it to friends; they use **Join a Trip** to enter it.

## Security notes (important)

- **The anon key is public by design** — it's safe to ship in the app.
  Never put the `service_role` key or the database password in the app or `.env`.
- **The Trip Code is the password.** Anyone with the code can view **and edit**
  that trip (there is no login in v1). Codes are 6 chars from a 31-char
  alphabet (~900M combinations), but still share them only with your trip group.
- The SQL policies allow anon read/write on the `trips` table; protection
  relies on knowing the id/code. Fine for a personal/friends app; add
  Supabase Auth + per-user policies later if you need hard guarantees.

## How sync works (v1 semantics)

- Each shared trip is stored as one row whose `data` JSONB holds the whole
  trip (same shape as AsyncStorage).
- Every local save pushes the trip (`updated_at` stamped; last-write-wins).
- Realtime broadcasts other devices' changes; newer `updated_at` wins.
  If you have unsynced offline edits, they win over an incoming remote
  change (your next push overwrites) — see `src/sync/tripSync.ts`.
- Known limits: no per-expense merge/conflict resolution, no presence
  indicators, pushes retry on the next save/launch (no background sync).
