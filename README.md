# Minutes to Missions

Paste messy meeting notes — get a shareable action board with owners, dates,
decisions, and an honest score for whether the meeting could have been an email.

**Netlify Unwrapped — Track 2: Work tools.** Entrant: ALDI FERDIANSYAH
(masaldie71@gmail.com), solo. Live: https://minutes-to-missions.netlify.app/
Deadline: **14 Dec 2026 23:59 PT (15 Dec 14:59 WIB)**. Freeze after that until
the 18 Dec announcement.

## Primitives (both core, not decoration)

- **Netlify AI Gateway** — the entire transformation. One structured call
  (official OpenAI SDK, `gpt-5-nano`, JSON mode) turns raw notes into a board.
  Without it there is no product; the offline parser is only an honest
  fallback, labeled as such.
- **Netlify Database** — boards, share links, the wall, deduped view counts,
  rate limits, and the generation cache. Without it the app has no memory.

## What it does

- Free-text paste (up to 20,000 chars, no mandatory fields) + one-click sample.
- Tone control (Concise / Detailed / Playful) + Regenerate.
- Board: headline, "could this have been an email?" meter (0–100 + one witty
  line), To do / Doing / Done columns, decisions, risks.
- Inline editing before publish; publish to the wall; share link `/b/:id`
  with dynamic Open Graph tags; **1080×1920 (9:16)** download card.
- Generation cache (same notes + tone → no second AI call, 24 h), limits
  10 AI generations/IP/day and 500/site/day, deduped views (one per IP+board+day).
- Checklist progress (saved locally), Markdown export/copy, .txt/.md upload or drop, draft autosave.
- Extractive offline fallback parser — a real board from your notes, not a
  generic template.

## Repo layout

```
public/            index.html, app.js, board-export.js, styles.css, sample.txt, walkthrough.mp4, og.png
netlify/functions/ boards.js  (generate / publish / wall / get / remove)
                   share.js   (/b/:id — app shell with dynamic OG tags)
netlify/database/migrations/ 0001_boards.sql
lib/parse.js       validation + extractive parser + email score (pure, tested)
scripts/           board.test.mjs + export.test.mjs + pack.test.mjs (45 unit tests), smoke.mjs (end-to-end)
docs/              BEDAH.md (championship bedah), DEPLOY.md, SUBMIT.md
```

## Commands

```bash
npm test                    # unit tests (45 tests)
npm run dev                 # netlify dev --offline (port 8888)
node scripts/smoke.mjs <url> [--require-ai]
```

Local dev notes: the CLI on this VM needs `XDG_CONFIG_HOME=/tmp/nt-config`
(the default config file hits an EPERM chown). In local dev, `/api/boards/*`
does not route (dev-runner limitation) — call
`/.netlify/functions/boards/<action>` instead; production routes `/api/*`
via the function `config.path`. No local Postgres on this VM, so the offline
smoke only covers generate (offline fallback); publish/wall/get/delete/dedup
and `--require-ai` run against the deployed site.

## Status (9 Dec 2026)

- Unit tests: **45/45 green** (verified 10 Dec 2026).
- Offline dev smoke: home 200 (0.03 s warm), generate 200 (0.13 s, offline
  fallback, sample → 6 actions, 3 decisions, 2 risks, clean titles/owners/dates).
- Deploy: **ready, needs token** — see `docs/DEPLOY.md`.
- Submit form: fields ready in `docs/SUBMIT.md` — the parent submits it
  (with the 🚀 pre-submit report). Do not submit from here.
