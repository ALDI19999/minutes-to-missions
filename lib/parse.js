// Minutes to Missions — pure logic: validation, extractive fallback parser,
// "could-have-been-an-email" score. No side effects, no network, no DB.
// Fully unit-testable; the same code runs in tests and in the Function.
// Plain JavaScript (no TypeScript syntax) so it runs under plain node.

import { createHash } from 'node:crypto'

export const LIMITS = {
  notesMax: 20000,
  actionsMax: 12,
  decisionsMax: 6,
  risksMax: 6,
  headlineMax: 120,
  titleMax: 140,
  ownerMax: 40,
  dueMax: 40,
  textMax: 160,
  emailLineMax: 140,
}

export const TONES = ['concise', 'detailed', 'playful']

function fail(message) {
  throw new Error(message)
}

function clean(value, max, label) {
  if (typeof value !== 'string') fail(`${label} must be text.`)
  const text = value.trim().replace(/\s+/g, ' ')
  if (!text || text.length > max) fail(`${label} must be 1–${max} characters.`)
  return text
}

function optClean(value, max, label) {
  if (value === null || value === undefined || value === '') return null
  return clean(value, max, label)
}

/** Validate the generate input: { notes, tone }. Notes keep their newlines —
 * the parser splits on them. Only the length is capped. */
export function readNotes(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Expected a JSON object.')
  if (typeof value.notes !== 'string') fail('Notes must be text.')
  const notes = value.notes.trim()
  if (!notes || notes.length > LIMITS.notesMax) fail(`Notes must be 1–${LIMITS.notesMax} characters.`)
  const tone = value.tone === undefined ? 'concise' : value.tone
  if (typeof tone !== 'string' || !TONES.includes(tone)) {
    fail('Tone must be concise, detailed, or playful.')
  }
  return { notes, tone }
}

function readAction(value, index) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`Action ${index + 1} is invalid.`)
  const priority = value.priority
  if (priority !== 'high' && priority !== 'medium' && priority !== 'low') {
    fail(`Action ${index + 1} needs a priority of high, medium, or low.`)
  }
  const status = value.status
  if (status !== 'todo' && status !== 'doing' && status !== 'done') {
    fail(`Action ${index + 1} needs a status of todo, doing, or done.`)
  }
  return {
    title: clean(value.title, LIMITS.titleMax, `Action ${index + 1} title`),
    owner: optClean(value.owner, LIMITS.ownerMax, `Action ${index + 1} owner`),
    due: optClean(value.due, LIMITS.dueMax, `Action ${index + 1} due date`),
    priority,
    status,
  }
}

/** Validate a full board object strictly (used for publish + AI output). */
export function readBoard(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Expected a board object.')
  if (!Array.isArray(value.actions) || value.actions.length > LIMITS.actionsMax) {
    fail(`Actions must be a list of at most ${LIMITS.actionsMax}.`)
  }
  if (!Array.isArray(value.decisions) || value.decisions.length > LIMITS.decisionsMax) {
    fail(`Decisions must be a list of at most ${LIMITS.decisionsMax}.`)
  }
  if (!Array.isArray(value.risks) || value.risks.length > LIMITS.risksMax) {
    fail(`Risks must be a list of at most ${LIMITS.risksMax}.`)
  }
  const emailScore = value.emailScore
  if (typeof emailScore !== 'number' || !Number.isInteger(emailScore) || emailScore < 0 || emailScore > 100) {
    fail('Email score must be a whole number from 0 to 100.')
  }
  const source = value.source
  if (source !== 'gateway' && source !== 'offline' && source !== 'cache') {
    fail('Source must be gateway, offline, or cache.')
  }
  return {
    headline: clean(value.headline, LIMITS.headlineMax, 'Headline'),
    emailScore,
    emailLine: clean(value.emailLine, LIMITS.emailLineMax, 'Email line'),
    actions: value.actions.map((a, i) => readAction(a, i)),
    decisions: value.decisions.map((d, i) => clean(d, LIMITS.textMax, `Decision ${i + 1}`)),
    risks: value.risks.map((r, i) => clean(r, LIMITS.textMax, `Risk ${i + 1}`)),
    source,
  }
}

/** Stable hash of (notes + tone) for the generation cache. */
export function hashInput(notes, tone) {
  return createHash('sha256').update(tone + '\n' + notes).digest('hex')
}

// ---------------------------------------------------------------------------
// Extractive fallback parser: turns raw notes into a real board without AI.
// ---------------------------------------------------------------------------

const MONTHS = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec'
const DATE_RE = new RegExp(
  `\\b(\\d{1,2}\\s+(?:${MONTHS})[a-z]*|(?:${MONTHS})[a-z]*\\s+\\d{1,2}|\\d{4}-\\d{2}-\\d{2}|tomorrow|next\\s+(?:week|monday|tuesday|wednesday|thursday|friday)|by\\s+(?:eod|friday|monday|end of (?:week|day))|eod|end of (?:week|day))\\b`,
  'i',
)
const OWNER_COLON_RE = /^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*:\s*(.+)$/
const OWNER_TAG_RE = /\(?\s*(?:owner|assignee|responsible)\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\)?/i
const DASH_OWNER_RE = /^(.+?)\s+[-–—]\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\.?\s*$/

function extractDue(line) {
  const m = line.match(DATE_RE)
  if (!m) return null
  const raw = m[0].replace(/^by\s+/i, '').trim()
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

function extractOwner(line) {
  let m = line.match(OWNER_COLON_RE)
  if (m && !/^(todo|action|note|decided|agreed|risk|blocker|decision)$/i.test(m[1])) {
    return { owner: m[1], rest: m[2].trim() }
  }
  m = line.match(OWNER_TAG_RE)
  if (m) return { owner: m[1], rest: line.replace(m[0], '').trim() }
  m = line.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:will|is|has)\b/)
  if (m && !/^(we|they|it|the|this)$/i.test(m[1])) {
    const rest = line.slice(m[1].length).trim().replace(/^(will|is|has)\s+/i, '')
    return { owner: m[1], rest }
  }
  m = line.match(DASH_OWNER_RE)
  if (m) return { owner: m[2], rest: m[1].trim() }
  return { owner: null, rest: line }
}

function priorityOf(line) {
  if (/\b(urgent|asap|critical|p0|blocking|must|today)\b/i.test(line)) return 'high'
  if (/\b(nice to have|someday|low priority|whenever|eventually)\b/i.test(line)) return 'low'
  return 'medium'
}

function statusOf(line) {
  if (/^\s*(?:[-*•·]\s*)?(?:\[[xX]\]|✓|done\b|completed\b|finished\b)/i.test(line)) return 'done'
  if (/\b(in progress|doing|wip|working on|underway)\b/i.test(line)) return 'doing'
  return 'todo'
}

function stripMarker(line) {
  return line
    .replace(/^\s*(?:[-*•·]\s*|\d+[.)]\s*)?(?:\[[ xX]\]\s*)?/, '')
    .replace(/^(?:todo|action|action item)\s*:?\s*/i, '')
    .trim()
}

function isDecision(line) {
  return /\b(decided|agreed|decision|resolved|approved|confirmed|we('ll| will) go with|chosen|picked)\b/i.test(line)
}

function isRisk(line) {
  return /\b(risk|blocker|blocked|concern|depends on|waiting on|at risk|watch out|if we don't)\b/i.test(line)
}

function isAction(line) {
  return (
    /^\s*(?:[-*•·]|\d+[.)]|\[[ xX]\])\s+/.test(line) ||
    OWNER_COLON_RE.test(line) ||
    /\b(todo|action|action item|owner|assignee|follow up|next step|deliver|ship|send|prepare|draft|schedule|book|call|email|review|update|fix|create|finish|complete|write|build|test|deploy|share|present|organize|arrange|plan|design|research|check|follow)\b/i.test(line) ||
    /\b(should|must|needs to|will)\b/i.test(line)
  )
}

export function emailScoreFor(actionCount, decisionCount, riskCount, lineCount) {
  let score = 50
  if (decisionCount === 0) score += 20
  if (actionCount === 0) score += 15
  if (lineCount < 5) score += 10
  if (decisionCount >= 3) score -= 20
  if (riskCount >= 2) score -= 10
  if (actionCount >= 5) score -= 10
  score = Math.max(0, Math.min(100, score))
  const line =
    score >= 80
      ? 'This one was an email wearing a meeting costume.'
      : score >= 60
        ? 'Most of this could have been an email.'
        : score >= 40
          ? 'Half meeting, half email — the discussion earned its keep.'
          : 'This one earned its calendar invite.'
  return { score, line }
}

export function extractBoard(notes, tone = 'concise') {
  const lines = notes
    .split(/\r?\n/)
    .flatMap(l => l.trim().split(/(?<=[.!?])\s+(?=[A-Z])/))
    .map(l => l.trim())
    .filter(Boolean)
  const actions = []
  const decisions = []
  const risks = []
  const seen = new Set()
  for (const line of lines) {
    if (isDecision(line) && decisions.length < LIMITS.decisionsMax) {
      const text = stripMarker(line).replace(/^(decided|agreed|decision|resolved|approved|confirmed)\s*:?\s*/i, '').trim()
      if (text.length > 3 && text.length <= LIMITS.textMax) decisions.push(text)
      continue
    }
    if (isRisk(line) && risks.length < LIMITS.risksMax) {
      const text = stripMarker(line).replace(/^(risk|blocker|blocked|concern)\s*:?\s*/i, '').trim()
      if (text.length > 3 && text.length <= LIMITS.textMax) risks.push(text)
      continue
    }
    if (isAction(line) && actions.length < LIMITS.actionsMax) {
      const due = extractDue(line)
      const { owner, rest } = extractOwner(stripMarker(line))
      let title = rest
        .replace(DATE_RE, '')
        .replace(/\([^)]*\b(urgent|asap|critical)\b[^)]*\)/gi, ' ')
        .replace(/\s+(by|due|for)[\s,;:.]*$/i, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s,;:.]+$/, '')
        .trim()
      // Sentence-initial capitals become list-style lowercase ("Schedule…" → "schedule…").
      // All-caps starts ("QA…") are left alone.
      if (/^[A-Z][a-z]/.test(title)) title = title.charAt(0).toLowerCase() + title.slice(1)
      if (title.length < 3 || title.length > LIMITS.titleMax) continue
      const key = title.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      actions.push({ title, owner, due, priority: priorityOf(line), status: statusOf(line) })
    }
  }
  const { score, line } = emailScoreFor(actions.length, decisions.length, risks.length, lines.length)
  const headline =
    decisions[0] ??
    (actions[0] ? actions[0].title : null) ??
    'Meeting notes, turned into missions.'
  return {
    headline: headline.slice(0, LIMITS.headlineMax),
    emailScore: score,
    emailLine: line,
    actions,
    decisions,
    risks,
    source: 'offline',
  }
}
