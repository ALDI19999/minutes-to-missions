// Minutes to Missions — share page: /b/:id serves the app shell with dynamic
// Open Graph tags so a shared board previews with its real headline and top
// action instead of a generic link. Plain JavaScript.

import { getDatabase } from '@netlify/database'

const SITE_NAME = 'Minutes to Missions'

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function shell({ title, description }) {
  const safeTitle = escapeHtml(title)
  const safeDesc = escapeHtml(description)
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle} — ${SITE_NAME}</title>
<meta name="description" content="${safeDesc}">
<meta property="og:type" content="website">
<meta property="og:title" content="${safeTitle} — ${SITE_NAME}">
<meta property="og:description" content="${safeDesc}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle} — ${SITE_NAME}">
<meta name="twitter:description" content="${safeDesc}">
<link rel="stylesheet" href="/styles.css">
<script src="/app.js" defer></script>
</head>
<body>
<header class="site-header">
  <a class="brand" href="/">Minutes to Missions</a>
  <span class="tagline">Paste meeting notes. Get missions.</span>
</header>
<main id="app" class="wrap"></main>
<footer class="site-footer">
  <p>Built for Netlify Unwrapped — Track 2: Work tools. AI Gateway + Database.</p>
</footer>
</body>
</html>`
}

export async function handler(event) {
  // id from the path: /b/<id> in production, or /.netlify/functions/share/b/<id> in dev.
  const m = (event.path || '').match(/\/b\/([0-9a-f-]{36})/i)
  const id = m ? m[1] : null
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ''))
  let title = 'Turn meeting notes into missions'
  let description = 'Paste messy meeting notes and get a shareable action board — owners, dates, decisions, and a could-this-have-been-an-email score.'
  if (isUuid) {
    try {
      const raw = await getDatabase()
      // @netlify/database v2 has no db.query() — the pg Pool lives on db.pool.
      const db = { ...raw, query: (text, params) => raw.pool.query(text, params) }
      const { rows } = await db.query(
        `SELECT board->>'headline' AS headline,
                board->'actions'->0->>'title' AS top_action,
                (board->>'emailScore')::int AS email_score
         FROM boards WHERE id = $1`,
        [id],
      )
      if (rows.length) {
        title = rows[0].headline
        const parts = []
        if (rows[0].top_action) parts.push('Top action: ' + rows[0].top_action)
        if (rows[0].email_score !== null && rows[0].email_score !== undefined) {
          parts.push('Email score: ' + rows[0].email_score + '/100')
        }
        if (parts.length) description = parts.join(' · ')
      }
    } catch {
      // Fall back to the generic shell; the app itself will show the state.
    }
  }
  return {
    statusCode: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    body: shell({ title, description }),
  }
}
