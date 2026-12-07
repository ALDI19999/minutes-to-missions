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

## Status deploy 8 Des 03:3x WIB (deploy ke-6, ID 6b171734e94001fb86761548)
- Live: https://minutes-to-missions.netlify.app — smoke 11/14 PASS.
- Perbaikan di commit ini: `node_bundler = "esbuild"` + redirect /api + /b (netlify.toml); adaptor `db.query()` untuk @netlify/database v2 (pool) di boards.js + share.js; SSO login dimatikan (sso_login=false).
- `NETLIFY_DB_URL` sudah di-set via API ke connection string readonly (satu-satunya yang diekspos API) — SELECT jalan (wall kosong, get 404 benar), tapi publish 500 `permission denied for table daily_limits`. BUTUH: URL read-write dari dashboard (Site → Database) → ganti NETLIFY_DB_URL → redeploy → publish hijau → seed wall (paste sample, generate, Publish to the wall).
- AI Gateway: 6x production deploy, tapi `OPENAI_API_KEY` tidak ter-inject di function runtime (source=offline). `ai_gateway_disabled: False`, token endpoint `/ai-gateway/token` jalan (akun bisa pakai gateway). BUTUH: cek toggle "AI Features" di dashboard (Site → AI Gateway / Settings) → redeploy → smoke harus `source=gateway`.

## Status REDEPLOY 8 Des ~03:5x WIB (deploy ke-12, ID 6b171ba6d2ad959b2d9b3fae) — SMOKE 25/25 ✅
- **DB hijau:** NETLIFY_DB_URL read-write (diganti via dashboard 03:37) → publish 201, id+token, wall, dedup view semua PASS.
- **Gateway — 2 akar masalah, 2 perbaikan (commit baru, di bawah):**
  1. **Fungsi v1 tidak dapat inject gateway.** Diag runtime 8 Des membuktikan: fungsi v1 (`handler(event)`, runtimeAPIVersion 1) → `OPENAI_API_KEY/BASE_URL` + `NETLIFY_AI_GATEWAY_KEY/BASE_URL` SEMUA false; fungsi v2 (default export) → openaiKey/openaiBase/gwKey TRUE. Jadi `boards.js` dikonversi ke format v2 (default export + adaptor req→event; seluruh logika handler tidak berubah). `share.js` tetap v1 (tidak butuh AI). Docs resmi mengonfirmasi inject hanya terdokumentasi untuk SDK tanpa argumen di Functions — tapi di praktiknya situs ini hanya menginject ke v2.
  2. **gpt-5-nano mengembalikan konten KOSONG.** Setelah inject jalan, generate masih `source=offline` dengan error `Unexpected end of JSON input`: model reasoning menghabiskan budget `max_completion_tokens: 800` untuk reasoning tersembunyi, output 0 token. Perbaikan: `max_completion_tokens: 4000` + `reasoning_effort: 'minimal'`.
- **Cache basi dibersihkan:** 3 baris `generation_cache` dari era offline dihapus via driver serverless `@netlify/database` (driver pg langsung gagal SSL dari VM; token PAT baru `minutes-to-missions-redeploy`, exp 15 Des 03:37 WIB — nilai token TIDAK PERNAH ditulis di file/laporan).
- **CLI hilang:** `/usr/bin/netlify` tidak ada lagi di VM ini (kemungkinan refresh VM) — deploy jalan via `npx -y netlify-cli@27.23.1`.
- **Smoke akhir `--require-ai`: 25/25 PASS, 0 FAIL** (generate 2744ms, source=gateway, headline AI asli).
- **Wall ter-seed:** 1 board AI ("Launch date moved to Dec 18; QA delay, pricing locked, and rollout plan set"), share `/b/1788f223-8e5f-4018-b90e-0736bc16929a` HTTP 200. Seed dilakukan via API (generate+publish), bukan browser. Token delete seed tersimpan lokal di `.seed-board.json` (git-ignored, TIDAK di-commit).
- **Catatan:** token endpoint gateway `GET /sites/{id}/ai-gateway/token` mengembalikan token terikat IP peminta (`mismatched_client_ip` bila dipakai dari IP lain) — token itu TIDAK dipakai oleh fungsi; fungsi memakai inject runtime. Jangan hardcode API key; jangan ubah toggle tim.
- `netlify env:set` diam-diam gagal di VM ini (CLI menelan 403 scope Pro / 422 secret). Set env HANYA via API langsung: POST /accounts/{account_id}/env?site_id={site_id} body [{"key":..., "is_secret":false, "values":[{"context":"production","value":"..."}]}] (tanpa "scopes").
