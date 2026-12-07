// Minutes to Missions — unit tests for lib/parse.js (pure logic only).
// Run: npm test

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import {
  readNotes,
  readBoard,
  extractBoard,
  hashInput,
  emailScoreFor,
  LIMITS,
} from '../lib/parse.js'

const root = dirname(fileURLToPath(import.meta.url))
const sample = readFileSync(join(root, '..', 'public', 'sample.txt'), 'utf8')

function validBoard() {
  return {
    headline: 'Launch moved to Dec 18',
    emailScore: 42,
    emailLine: 'Half meeting, half email.',
    actions: [{ title: 'Finish onboarding flow', owner: 'Maya', due: 'Dec 12', priority: 'high', status: 'todo' }],
    decisions: ['Launch date moves to Dec 18'],
    risks: ['Payment review still pending'],
    source: 'gateway',
  }
}

// --- readNotes ---

test('readNotes accepts valid notes and tone', () => {
  assert.deepEqual(readNotes({ notes: 'hello', tone: 'playful' }), { notes: 'hello', tone: 'playful' })
})

test('readNotes defaults tone to concise', () => {
  assert.equal(readNotes({ notes: 'hello' }).tone, 'concise')
})

test('readNotes rejects missing notes', () => {
  assert.throws(() => readNotes({}), /Notes/)
})

test('readNotes rejects empty notes', () => {
  assert.throws(() => readNotes({ notes: '   ' }), /Notes/)
})

test('readNotes rejects notes over the limit', () => {
  assert.throws(() => readNotes({ notes: 'x'.repeat(LIMITS.notesMax + 1) }), /Notes/)
})

test('readNotes accepts notes at the limit', () => {
  assert.equal(readNotes({ notes: 'x'.repeat(LIMITS.notesMax) }).notes.length, LIMITS.notesMax)
})

test('readNotes rejects unknown tone', () => {
  assert.throws(() => readNotes({ notes: 'hi', tone: 'angry' }), /Tone/)
})

test('readNotes rejects non-object input', () => {
  assert.throws(() => readNotes('hello'), /JSON object/)
})

// --- readBoard ---

test('readBoard accepts a valid board', () => {
  assert.equal(readBoard(validBoard()).headline, 'Launch moved to Dec 18')
})

test('readBoard rejects more than 12 actions', () => {
  const b = validBoard()
  b.actions = Array.from({ length: 13 }, (_, i) => ({ title: 'Task ' + i, owner: null, due: null, priority: 'medium', status: 'todo' }))
  assert.throws(() => readBoard(b), /Actions/)
})

test('readBoard rejects emailScore above 100', () => {
  const b = validBoard()
  b.emailScore = 101
  assert.throws(() => readBoard(b), /Email score/)
})

test('readBoard rejects non-integer emailScore', () => {
  const b = validBoard()
  b.emailScore = 42.5
  assert.throws(() => readBoard(b), /Email score/)
})

test('readBoard rejects unknown source', () => {
  const b = validBoard()
  b.source = 'magic'
  assert.throws(() => readBoard(b), /Source/)
})

test('readBoard rejects bad action priority', () => {
  const b = validBoard()
  b.actions[0].priority = 'critical'
  assert.throws(() => readBoard(b), /priority/)
})

test('readBoard rejects bad action status', () => {
  const b = validBoard()
  b.actions[0].status = 'blocked'
  assert.throws(() => readBoard(b), /status/)
})

test('readBoard allows null owner and due', () => {
  const b = validBoard()
  b.actions[0].owner = null
  b.actions[0].due = null
  assert.equal(readBoard(b).actions[0].owner, null)
})

test('readBoard rejects more than 6 decisions', () => {
  const b = validBoard()
  b.decisions = Array.from({ length: 7 }, (_, i) => 'Decision ' + i)
  assert.throws(() => readBoard(b), /Decisions/)
})

// --- hashInput ---

test('hashInput is stable for the same input', () => {
  assert.equal(hashInput('abc', 'concise'), hashInput('abc', 'concise'))
})

test('hashInput differs by tone', () => {
  assert.notEqual(hashInput('abc', 'concise'), hashInput('abc', 'playful'))
})

test('hashInput differs by notes', () => {
  assert.notEqual(hashInput('abc', 'concise'), hashInput('abd', 'concise'))
})

// --- emailScoreFor ---

test('emailScoreFor: empty meeting scores very high', () => {
  const { score, line } = emailScoreFor(0, 0, 0, 3)
  assert.equal(score, 95)
  assert.match(line, /email wearing a meeting costume/)
})

test('emailScoreFor: decision-heavy meeting scores low', () => {
  const { score } = emailScoreFor(6, 4, 2, 20)
  assert.ok(score < 40, 'expected <40, got ' + score)
})

test('emailScoreFor: mid bands pick the right line', () => {
  assert.match(emailScoreFor(2, 1, 0, 10).line, /Half meeting/)
  assert.match(emailScoreFor(0, 1, 0, 10).line, /Most of this could have been an email/)
})

// --- extractBoard ---

test('extractBoard on the sample: finds actions with owners and due dates', () => {
  const board = extractBoard(sample)
  assert.ok(board.actions.length >= 5, 'expected >=5 actions, got ' + board.actions.length)
  const onboarding = board.actions.find(a => /onboarding/i.test(a.title))
  assert.ok(onboarding, 'onboarding action missing')
  assert.equal(onboarding.owner, 'Maya')
  assert.ok(onboarding.due, 'onboarding due missing')
  assert.equal(onboarding.priority, 'high')
})

test('extractBoard on the sample: finds decisions and risks', () => {
  const board = extractBoard(sample)
  assert.ok(board.decisions.length >= 2, 'expected >=2 decisions, got ' + board.decisions.length)
  assert.ok(board.risks.length >= 1, 'expected >=1 risk, got ' + board.risks.length)
  assert.match(board.headline, /Dec 18|launch/i)
})

test('extractBoard: owner from "Name:" prefix', () => {
  const board = extractBoard('Maya: finish the report by Dec 12')
  assert.equal(board.actions[0].owner, 'Maya')
  assert.equal(board.actions[0].due, 'Dec 12')
})

test('extractBoard: owner from "(owner: Name)" tag', () => {
  const board = extractBoard('- Draft the announcement (owner: Rizky) by Dec 10')
  assert.equal(board.actions[0].owner, 'Rizky')
})

test('extractBoard: [x] marks an action done', () => {
  const board = extractBoard('- [x] Book the venue')
  assert.equal(board.actions[0].status, 'done')
})

test('extractBoard: urgent lines are high priority', () => {
  const board = extractBoard('- Fix the login bug ASAP')
  assert.equal(board.actions[0].priority, 'high')
})

test('extractBoard: dedupes identical actions', () => {
  const board = extractBoard('- Send the invoice\n- Send the invoice\n- Send the invoice')
  assert.equal(board.actions.length, 1)
})

test('extractBoard: caps actions at 12', () => {
  const notes = Array.from({ length: 20 }, (_, i) => '- Task number ' + i).join('\n')
  const board = extractBoard(notes)
  assert.equal(board.actions.length, 12)
})

test('extractBoard: empty notes still return a usable board', () => {
  const board = extractBoard('just chatting, no decisions')
  assert.equal(board.actions.length, 0)
  assert.equal(board.source, 'offline')
  assert.ok(board.emailScore >= 80)
})

test('extractBoard: tomorrow is parsed as a due date', () => {
  const board = extractBoard('- Set up staging by tomorrow')
  assert.equal(board.actions[0].due, 'Tomorrow')
})

test('extractBoard: header line is not an action', () => {
  const board = extractBoard('Weekly sync — product launch\n- Maya: finish the report by Dec 12')
  assert.equal(board.actions.length, 1)
  assert.equal(board.actions[0].owner, 'Maya')
})

test('extractBoard: trailing "by Dec 10" leaves a clean title', () => {
  const board = extractBoard('- Rizky: draft the announcement by Dec 10.')
  assert.equal(board.actions[0].title, 'draft the announcement')
  assert.equal(board.actions[0].due, 'Dec 10')
})

test('extractBoard: trailing "due Dec 12" leaves a clean title', () => {
  const board = extractBoard('- Dina: prepare the pricing page update, due Dec 12.')
  assert.equal(board.actions[0].title, 'prepare the pricing page update')
})

test('extractBoard: "— Name." at the end is the owner', () => {
  const board = extractBoard('- Schedule the launch rehearsal for Dec 16 — Rizky.')
  assert.equal(board.actions[0].owner, 'Rizky')
  assert.equal(board.actions[0].due, 'Dec 16')
  assert.equal(board.actions[0].title, 'schedule the launch rehearsal')
})

test('extractBoard: "Name will …" is owned by Name', () => {
  const board = extractBoard('Maya will share the QA checklist with the team today.')
  assert.equal(board.actions[0].owner, 'Maya')
  assert.equal(board.actions[0].title, 'share the QA checklist with the team today')
})

test('extractBoard: urgency parenthetical is stripped from the title', () => {
  const board = extractBoard('- Maya: finish onboarding by Dec 12 (urgent — blocks the launch)')
  assert.equal(board.actions[0].title, 'finish onboarding')
  assert.equal(board.actions[0].priority, 'high')
})
