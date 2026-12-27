# Online Duel (Supabase beta) setup

Lane Dash online Duel uses Supabase Anonymous Auth, Postgres RPCs for the private room registry, and
private Realtime Broadcast channels for guest input and host state. Offline play does not need any
of this configuration and keeps working when online is unavailable.

## 1. Create the Supabase project settings

1. Create a Supabase project.
2. In **Authentication → Providers → Anonymous Sign-Ins**, enable anonymous sign-ins.
3. Apply `migrations/20261227000000_duel_rooms.sql` with `supabase db push` or paste it into the
   Supabase SQL editor. The migration creates tables, RPCs, grants and Realtime Authorization
   policies; it does not alter `realtime.messages` ownership.
4. In **Project Settings → Realtime**, turn off **Allow public access** so private channel
   authorization is enforced.
5. Keep the initial admission limit at one active room. Change it only when ready:

   ```sql
   update public.duel_config set max_active_rooms = 2 where id = true;
   ```

6. Optional: schedule `select public._duel_cleanup_stale();` periodically to mark expired anonymous
   rooms as expired. Admission also ignores stale leases even before cleanup runs.
7. Before publicly sharing invite links, enable CAPTCHA/Turnstile on anonymous sign-ins, review Auth
   rate limits, and add a cleanup policy for old anonymous users and finished rooms.

## 2. Configure the browser build

Only the project URL and the **publishable** (or legacy `anon`) key belong in the browser. Never put
a `service_role` or `sb_secret_...` key in browser configuration.

```powershell
Copy-Item .env.example .env.local
# edit .env.local:
# SUPABASE_URL=https://your-project-ref.supabase.co
# SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
bun scripts/apply-public-config.mjs
```

The generator writes the gitignored `src/net/public-config.env.js` and refuses secret keys; do not
commit that file. `src/net/public-config.js` only contains the empty loader defaults.

**Vercel (recommended):** add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Project Settings →
Environment Variables for the environments you deploy, then deploy normally with no build command.
`api/config.js` is a small serverless function that returns only the public URL and publishable key
from those runtime env vars; the browser fetches `/api/config` when online play is opened. If the
variables are missing, online play shows its unavailable state while offline play still works.
`.env.local` is not uploaded.

**Local development:** fill `.env.local` and run `bun scripts/apply-public-config.mjs` once to create
the gitignored `src/net/public-config.env.js`; a plain static server cannot run `/api/config`. Leave
it ungenerated to use the offline-only state locally.

## 3. What is protected where

- `duel_rooms`, `duel_members` and `duel_config` have RLS enabled and no direct `anon` or
  `authenticated` table privileges. Members read room state only through security-definer RPCs.
- Room codes are four characters from an unambiguous alphabet, unique across active rooms. Create
  and join use transaction advisory locks and row locks so a third player cannot join.
- The host holds a 30-second lease renewed every 15 seconds while the room is active. Stale rooms
  expire and stop counting against `max_active_rooms`.
- Realtime topics are `duel:<room-uuid>:state` and `duel:<room-uuid>:input:1`. Members can read the
  state topic; only the authenticated host can broadcast state; only the authenticated guest seat
  owner can broadcast input. Presence is limited to the state topic.
- The host browser runs the only authoritative `RaceSession`. The guest sends steering/action
  intents, never scores, hits or wins.
- Online friend results are shown in the result overlay but do not write offline medals, daily
  goals, paint unlocks or `rivalsWins`.

## 4. Network profile and beta behavior notes

- The host selects the round distance in the lobby (600, 900, 1200 or 1500 m; default 1200 m).
  The choice travels in presence for the guest lobby and in each `ROUND_PREPARE`; both clients
  generate the same course from the shared seed and distance.
- The optimized realtime profile sends host `STATE`/`KEYFRAME` packets at 15 Hz, guest steering
  at up to 15 Hz only when it changes plus a 500 ms keepalive, and piggybacks feedback events on
  the next state packet (discrete events flush separately at round end). Keyframes are sent every
  two seconds. This keeps the conservative two-way base rate near 60 billed messages/s, leaving
  headroom under the Free plan's 100/s throughput.
- Snapshots carry the host's server-clock `sentAt`; the guest interpolates against those
  timestamps with a 110 ms delay and 250 ms bounded extrapolation, so receipt jitter does not
  bend playback speed. Local steering predicts immediately and reconciles to host corrections.
- The host tab should stay foregrounded during a match. If it is hidden or suspended, the guest
  reports a missing-host timeout and the room is marked aborted.
- If the guest drops, the host pauses for up to ten seconds, then shows a connection-lost result
  without awarding wins. On return the host sends a full checkpoint and a synchronized resume
  countdown.
- Rematch generates a fresh match ID and seeds while keeping the same room. A connection-lost
  result cannot rematch with an empty seat; return home and create a new room.
- Free projects may pause after low activity and offer no guaranteed realtime latency. The UI shows
  a clear unavailable/reconnecting state and the offline game remains playable.
- The first private-channel join after a project has been idle can briefly return
  `MissingPartition` while Supabase prepares its daily Realtime message partitions. The client
  retries with backoff and shows "Waking Realtime… retrying" instead of trapping the lobby.
