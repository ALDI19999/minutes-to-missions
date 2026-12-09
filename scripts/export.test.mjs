import { test } from 'node:test'
import assert from 'node:assert/strict'
import { boardToMarkdown, progressOf, boardKey } from '../public/board-export.js'
const board = { headline: 'Launch moved', emailScore: 40, emailLine: 'Half email.', actions: [
  { title: 'Ship QA', owner: 'Ana', due: 'Dec 12', priority: 'high', status: 'todo' },
  { title: 'Lock pricing', owner: null, due: null, priority: 'medium', status: 'done' }],
  decisions: ['Launch Dec 18'], risks: ['QA delay'] }
test('markdown export is a real checklist with owners/dates', () => {
  const md = boardToMarkdown(board)
  assert.match(md, /- \[ \] Ship QA \(@Ana · due Dec 12 · high\)/)
  assert.match(md, /- \[x\] Lock pricing/)
  assert.match(md, /## Decisions\n- Launch Dec 18/)
})
test('progress counts done actions', () => {
  assert.deepEqual(progressOf(board), { done: 1, total: 2, pct: 50 })
  assert.deepEqual(progressOf({ actions: [] }), { done: 0, total: 0, pct: 0 })
})
test('checklist key prefers board id, falls back to headline slug', () => {
  assert.equal(boardKey(board, 'abc'), 'm2m:check:abc')
  assert.equal(boardKey(board), 'm2m:check:launch-moved')
})
import { extractBoard } from '../lib/parse.js'
test('offline parser splits single-line notes into missions', () => {
  const b = extractBoard('Budget review. Ana will send forecast by Dec 12. Decided: freeze hiring. Risk: vendor delay.')
  assert.ok(b.actions.some(a => a.owner === 'Ana' && /send forecast/.test(a.title)))
  assert.match(b.decisions[0], /freeze hiring/); assert.match(b.risks[0], /vendor delay/)
})
