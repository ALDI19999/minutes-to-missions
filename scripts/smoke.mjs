// Minutes to Missions — end-to-end smoke test.
// Usage: node scripts/smoke.mjs <base-url> [--require-ai]
// Default base: http://localhost:8888 (netlify dev).
// --require-ai: fail unless generate actually used the AI Gateway.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = dirname(fileURLToPath(import.meta.url))
const base = (process.argv[2] || 'http://localhost:8888').replace(/\/$/, '')
const requireAI = process.argv.includes('--require-ai')
const sample = readFileSync(join(root, '..', 'public', 'sample.txt'), 'utf8')

let passed = 0
let failed = 0
function check(name, ok, detail = '') {
  if (ok) {
    passed++
    console.log('  PASS  ' + name + (detail ? ' — ' + detail : ''))
  } else {
    failed++
    console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''))
  }
}

async function call(path, options = {}) {
  const started = Date.now()
  const res = await fetch(base + path, options)
  const ms = Date.now() - started
  let body = {}
  try { body = await res.json() } catch { body = {} }
  return { res, body, ms }
}

console.log('Smoke: ' + base + (requireAI ? ' (--require-ai)' : ''))

// 1. Home serves.
{
  const started = Date.now()
  const res = await fetch(base + '/')
  const ms = Date.now() - started
  const text = await res.text()
  check('home returns 200', res.status === 200, res.status + ' in ' + ms + 'ms')
  check('home contains the app title', text.includes('Minutes to Missions'))
}

// 2. Invalid generate → 400.
{
  const { res, body } = await call('/api/boards/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: '' }),
  })
  check('empty notes → 400', res.status === 400, res.status + ': ' + (body.error || ''))
}

// 3. Generate from the sample.
let board
{
  const { res, body, ms } = await call('/api/boards/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: sample, tone: 'concise' }),
  })
  check('generate returns 200', res.status === 200, res.status + ' in ' + ms + 'ms')
  board = body.board
  check('board has a headline', !!board?.headline, board?.headline || '')
  check('board has actions', (board?.actions?.length || 0) >= 1, (board?.actions?.length || 0) + ' actions')
  check('board has decisions', (board?.decisions?.length || 0) >= 1, (board?.decisions?.length || 0) + ' decisions')
  check('emailScore is 0–100', typeof board?.emailScore === 'number' && board.emailScore >= 0 && board.emailScore <= 100, String(board?.emailScore))
  check('source is gateway, cache, or offline', ['gateway', 'cache', 'offline'].includes(body.source), body.source)
  if (requireAI) check('source is gateway (require-ai)', body.source === 'gateway', body.source)
  console.log('        source=' + body.source + ', headline=' + JSON.stringify(board?.headline))
}

// 4. Same input again → cache hit (when DB is connected).
{
  const { res, body } = await call('/api/boards/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: sample, tone: 'concise' }),
  })
  check('repeat generate returns 200', res.status === 200, res.status + '')
  if (body.source === 'cache') check('repeat generate hits cache', true)
  else console.log('  NOTE  repeat generate source=' + body.source + ' (no DB in this environment — cache skipped)')
}

// 5. Publish the board.
let id
let token
{
  const { res, body, ms } = await call('/api/boards/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ board }),
  })
  check('publish returns 201', res.status === 201, res.status + ' in ' + ms + 'ms')
  id = body.id
  token = body.token
  check('publish returns id + token', !!id && !!token, id || '')
}

// 6. OG share page carries the headline.
if (id) {
  const started = Date.now()
  const res = await fetch(base + '/b/' + id)
  const ms = Date.now() - started
  const text = await res.text()
  check('share page returns 200', res.status === 200, res.status + ' in ' + ms + 'ms')
  check('share page has og:title with the headline', text.includes('og:title') && text.includes(board.headline.slice(0, 40)), 'og:title present')
}

// 7. GET the board: first view counts 1.
let views1
if (id) {
  const { res, body } = await call('/api/boards/get/' + id)
  check('get board returns 200', res.status === 200, res.status + '')
  views1 = body.views
  check('first view counts as 1', views1 === 1, 'views=' + views1)
}

// 8. GET again from the same IP: views must NOT increase (dedup).
if (id) {
  const { body } = await call('/api/boards/get/' + id)
  check('second view from same IP does not inflate views', body.views === views1, 'views=' + body.views + ' (was ' + views1 + ')')
}

// 9. Wall lists the published board.
if (id) {
  const { res, body, ms } = await call('/api/boards/wall')
  check('wall returns 200', res.status === 200, res.status + ' in ' + ms + 'ms')
  check('wall lists the published board', (body.boards || []).some(b => b.id === id), (body.boards || []).length + ' boards')
}

// 10. Delete without a token → 401.
if (id) {
  const { res } = await call('/api/boards/remove/' + id, { method: 'DELETE' })
  check('delete without token → 401', res.status === 401, res.status + '')
}

// 11. Delete with the token → 200, then GET → 404.
if (id) {
  const { res } = await call('/api/boards/remove/' + id, {
    method: 'DELETE',
    headers: { Authorization: 'Bearer ' + token },
  })
  check('delete with token → 200', res.status === 200, res.status + '')
  const after = await call('/api/boards/get/' + id)
  check('board is gone after delete (404)', after.res.status === 404, after.res.status + '')
}

// 12. Unknown board → 404.
{
  const { res } = await call('/api/boards/get/00000000-0000-0000-0000-000000000000')
  check('unknown board → 404', res.status === 404, res.status + '')
}

console.log('\n' + passed + ' passed, ' + failed + ' failed')
process.exit(failed ? 1 : 0)
