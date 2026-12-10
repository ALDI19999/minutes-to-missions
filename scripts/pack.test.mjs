import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const root = new URL('..', import.meta.url)
const read = p => readFileSync(new URL(p, root), 'utf8')

test('every local asset referenced by index.html and app.js exists in public/', () => {
  const refs = new Set()
  for (const src of [read('public/index.html'), read('public/app.js')]) {
    for (const m of src.matchAll(/(?:href|src)="\/([a-z0-9._-]+)"/gi)) refs.add(m[1])
    for (const m of src.matchAll(/from '\/([a-z0-9._-]+)'/gi)) refs.add(m[1])
    for (const m of src.matchAll(/fetch\('\/([a-z0-9._-]+)'\)/gi)) refs.add(m[1])
  }
  assert.ok(refs.has('board-export.js') && refs.has('walkthrough.mp4'))
  for (const ref of refs) assert.ok(existsSync(new URL('public/' + ref, root)), 'missing public/' + ref)
})

test('social card image is declared and shipped', () => {
  const html = read('public/index.html')
  assert.match(html, /property="og:image" content="https:\/\/minutes-to-missions\.netlify\.app\/og\.png"/)
  assert.match(html, /name="twitter:image"/)
  assert.ok(existsSync(new URL('public/og.png', root)))
})
