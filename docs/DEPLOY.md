# DEPLOY — Minutes to Missions (one-click steps)

Account: **mas aldie** / team slug `mas-aldie` (Free, credit-based), email
verified via Google OAuth. Repo: `aldyferdiansyah3-lang/minutes-to-missions`.
Site name: `minutes-to-missions` → https://minutes-to-missions.netlify.app/

## 0. Prereqs

- Netlify Personal Access Token (parent fetches it via browser). Export it:
  ```bash
  export NETLIFY_AUTH_TOKEN='<token>'
  export XDG_CONFIG_HOME=/tmp/nt-config   # VM workaround: default config hits EPERM chown
  ```
  (`NETLIFY_AUTH_TOKEN` is read by every `netlify` command below; never commit it.)
- CLI is installed: `netlify-cli/27.23.1` (`/usr/bin/netlify`).

## 1. Create the site (one command)

```bash
cd ~/workspace/netlify-unwrapped-kita
netlify sites:create --name minutes-to-missions --account-slug mas-aldie
```

## 2. Create the database + run migrations

```bash
netlify database init          # interactive: installs @netlify/database (already in package.json),
                               # scaffolds the starter migration, verifies the database
netlify database migrations apply
```

The migration file is `netlify/database/migrations/0001_boards.sql`
(tables: `boards`, `board_views`, `daily_limits`, `generation_cache`).
Verify: `netlify database status` should show the database as connected.

## 3. Check the AI Gateway wiring

The functions read `OPENAI_API_KEY` + `OPENAI_BASE_URL`, which Netlify AI
Gateway injects automatically when the gateway is enabled for the site.
Check with `netlify env:list` — both variables should be present. If they are
missing, enable AI Gateway in the dashboard (Site → AI Gateway) and redeploy.
**The live smoke with `--require-ai` is the real check** — it fails loudly
if the gateway is not wired.

## 4. Deploy to production

```bash
netlify deploy --prod
```

Then run the full live smoke (this is the gate — everything must be green):

```bash
node scripts/smoke.mjs https://minutes-to-missions.netlify.app --require-ai
```

Expected: 12+ PASS, 0 FAIL — including `source is gateway`, cache hit on the
repeat generate, view dedup (second view does not inflate), wall listing, and
delete + 404 after delete. If any step fails, fix and redeploy **before**
14 Dec 23:59 PT.

## 5. Seed the wall (so it is never empty)

```bash
# In the browser: open the live site, paste the sample meeting, generate,
# then "Publish to the wall". Verify the tile appears under "The wall".
```

## 6. Freeze rule — READ THIS

- **No production deploys after 14 Dec 2026 23:59 PT** until winners are
  announced (18 Dec). The judges assess the last production deploy before
  the deadline; a post-deadline deploy can disqualify the entry.
- Polishing runs 9–14 Dec; the final deploy is the H-1 deploy (14 Dec).
- After the deadline: only passive monitoring (site returns 200, wall filled,
  no errors). No `netlify deploy` of any kind.

## Local dev (for reference)

```bash
npm run dev   # http://localhost:8888 — offline mode
```

Local limits: `/api/boards/*` does not route in this dev runner — use
`/.netlify/functions/boards/<action>` (e.g. `/generate`). No local Postgres
on this VM, so publish/wall/get/delete return 503 offline; those paths are
covered by the live smoke. The share page `/b/:id` is served by the `share`
function in production; in dev the redirect serves the plain shell instead.
