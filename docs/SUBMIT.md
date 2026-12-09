# SUBMIT — Minutes to Missions (fields ready)

**Do NOT submit this form from this session.** The parent submits it after
the 🚀 pre-submit report. This file is the ready-to-paste package.

- **Name:** ALDI FERDIANSYAH
- **Email:** masaldie71@gmail.com
- **Teammate:** none (solo)
- **App name:** Minutes to Missions
- **One-line description:** Paste messy meeting notes and get a shareable action board — owners, dates, decisions, and a could-this-have-been-an-email score.
- **Theme:** Work tools
- **Primitive used:** Netlify AI Gateway + Netlify Database
- **Live site URL:** https://minutes-to-missions.netlify.app/
- **Code repo URL:** https://github.com/ALDI19999/minutes-to-missions
- **Netlify team slug:** mas-aldie
- **How does your app use the primitive?**
  > The entire transformation runs on Netlify AI Gateway: one structured call
  > (official OpenAI SDK, gpt-5-nano, JSON mode) turns raw meeting notes into
  > a board — headline, actions with owners/dates/priorities, decisions,
  > risks, and an email score. Netlify Database powers everything else:
  > boards, share links, the community wall, deduped view counts, rate
  > limits, and a generation cache so identical notes never cost a second
  > AI call. Without the gateway there is no board; without the database
  > the app has no memory. An extractive offline parser keeps the app
  > working when the AI is unavailable, and it is labeled as offline.
- **Screenshot / video:** screenshot of a generated board + the wall are in the
  repo: `docs/submit-board.png` + `docs/submit-wall.png` (real renders, 8 Des).
  Video walkthrough (silent screen recording, 30 detik, 1280x720):
  **https://minutes-to-missions.netlify.app/walkthrough.mp4** — file
  `public/walkthrough.mp4` in the repo. ✅ TERVERIFIKASI LIVE 8 Des 07:54 WIB:
  `/walkthrough.mp4` HTTP 200 (377.112 byte), favicon HTTP 200 (15.086 byte)
  — redeploy sudah jalan (deploy ke-12), peringatan 404 lama TIDAK berlaku lagi.
  Boy bisa rekam ulang versi narasi (Loom + suara) di poles H-2 13 Des bila mau;
  naskah: sample → generate → board → download kartu 9:16 → wall → share.

## Pre-submit checklist (all must be green)

- [ ] `npm test` — 39/39 green
- [ ] Live smoke: `node scripts/smoke.mjs https://minutes-to-missions.netlify.app --require-ai` — 0 FAIL
- [ ] Wall seeded with at least one published sample board
- [ ] Mobile check: open the live site on a phone-width viewport, generate a board, download the 9:16 card
- [ ] Share link check: open a `/b/<id>` link in a fresh tab — board loads, OG title shows the headline
- [ ] README + BEDAH.md in the repo; repo is public

## After submit

- Polishing continues until **14 Dec 23:59 PT** (deploy the final production
  version by then). Then **FREEZE — no production deploys until 18 Dec**.
- Winners announced 18 Dec on the finale livestream. If we win: reply to the
  verification email within 10 business days + W-8BEN (non-US).
