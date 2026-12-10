// Minutes to Missions — frontend. No build step, plain JavaScript.
'use strict'
import { boardToMarkdown, progressOf, boardKey } from '/board-export.js'

const app = document.getElementById('app')
let currentBoard = null
let currentNotes = ''
let editing = false
let mine = {}
try { mine = JSON.parse(localStorage.getItem('m2m:mine') || '{}') } catch { mine = {} }

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function applyChecklist(board, id) {
  try { const saved = JSON.parse(localStorage.getItem(boardKey(board, id)) || 'null')
    if (Array.isArray(saved)) board.actions.forEach((a, i) => { if (saved[i]) a.status = saved[i] }) } catch {}
}
function saveChecklist(board, id) {
  try { localStorage.setItem(boardKey(board, id), JSON.stringify(board.actions.map(a => a.status))) } catch {}
}
function wireChecklist(board, id, rerender) {
  app.querySelectorAll('[data-check]').forEach(box => box.addEventListener('change', () => {
    const a = board.actions[Number(box.dataset.check)]
    a.status = box.checked ? 'done' : 'todo'; saveChecklist(board, id); rerender()
  }))
}
function downloadText(name, text) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function api(path, options) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || ('Request failed (' + res.status + ')'))
  return data
}

function pill(text, kind) {
  return '<span class="pill ' + esc(kind) + '">' + esc(text) + '</span>'
}

function boardHtml(board, views) {
  const cols = { todo: [], doing: [], done: [] }
  board.actions.forEach((a, idx) => cols[a.status].push({ a, idx }))
  const colHtml = (key, title) => {
    const items = cols[key]
      .map(({ a, idx: i }) => {
        const meta = []
        if (a.owner) meta.push('<span data-field="owner">👤 ' + esc(a.owner) + '</span>')
        if (a.due) meta.push('<span data-field="due">📅 ' + esc(a.due) + '</span>')
        meta.push(pill(a.priority, a.priority))
        meta.push(pill(a.status, a.status))
        return '<div class="card-item" data-action="' + i + '">' +
          '<label class="check"><input type="checkbox" data-check="' + i + '"' + (a.status === 'done' ? ' checked' : '') + '> <span data-field="title">' + esc(a.title) + '</span></label>' +
          '<div class="meta">' + meta.join('') + '</div></div>'
      })
      .join('')
    return '<section class="col"><h3>' + title + ' (' + cols[key].length + ')</h3>' + (items || '<p class="empty">Nothing here.</p>') + '</section>'
  }
  const listHtml = (title, items) => {
    if (!items.length) return ''
    return '<section class="list"><h3>' + title + '</h3><ul>' +
      items.map(x => '<li data-field="item">' + esc(x) + '</li>').join('') + '</ul></section>'
  }
  const sourceNote = board.source === 'gateway'
    ? 'Written with Netlify AI Gateway.'
    : board.source === 'cache'
      ? 'Served from the generation cache — no AI call needed.'
      : 'The AI is resting — this board was built offline from your notes.'
  const prog = progressOf(board)
  return '<article class="board">' +
    '<h2 data-field="headline">' + esc(board.headline) + '</h2>' +
    '<div class="meter"><div class="score">' + board.emailScore + '/100</div>' +
    '<div class="bar"><i style="width:' + board.emailScore + '%"></i></div>' +
    '<p>' + esc(board.emailLine) + '</p>' +
    '<p class="hint">Could this meeting have been an email?</p></div>' +
    '<p class="progress" role="status">' + prog.done + '/' + prog.total + ' missions done (' + prog.pct + '%)</p>' +
    '<div class="columns">' + colHtml('todo', 'To do') + colHtml('doing', 'Doing') + colHtml('done', 'Done') + '</div>' +
    listHtml('Decisions', board.decisions) +
    listHtml('Risks', board.risks) +
    '<p class="source">' + esc(sourceNote) + (views != null ? ' · ' + views + ' view' + (views === 1 ? '' : 's') : '') + '</p>' +
    '</article>'
}

function readEditsFromDom() {
  if (!currentBoard) return
  const headlineEl = app.querySelector('[data-field="headline"]')
  if (headlineEl) currentBoard.headline = headlineEl.textContent.trim()
  app.querySelectorAll('.card-item').forEach(el => {
    const idx = Number(el.dataset.action)
    const action = currentBoard.actions[idx]
    if (!action) return
    const title = el.querySelector('[data-field="title"]')
    const owner = el.querySelector('[data-field="owner"]')
    const due = el.querySelector('[data-field="due"]')
    if (title) action.title = title.textContent.trim()
    if (owner) action.owner = owner.textContent.replace(/^👤\s*/, '').trim() || null
    if (due) action.due = due.textContent.replace(/^📅\s*/, '').trim() || null
  })
}

function downloadCard(board) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f7f5f0'
  ctx.fillRect(0, 0, 1080, 1920)
  ctx.fillStyle = '#b45309'
  ctx.fillRect(0, 0, 1080, 16)
  ctx.fillStyle = '#1c2333'
  ctx.font = '800 64px system-ui, sans-serif'
  wrapText(ctx, board.headline, 80, 160, 920, 84)
  ctx.fillStyle = '#5b6478'
  ctx.font = '400 40px system-ui, sans-serif'
  ctx.fillText('Could this have been an email?', 80, 560)
  ctx.fillStyle = '#1c2333'
  ctx.font = '800 140px system-ui, sans-serif'
  ctx.fillText(board.emailScore + '/100', 80, 700)
  ctx.fillStyle = '#5b6478'
  ctx.font = '400 36px system-ui, sans-serif'
  wrapText(ctx, board.emailLine, 80, 770, 920, 48)
  ctx.fillStyle = '#1c2333'
  ctx.font = '800 44px system-ui, sans-serif'
  ctx.fillText('Top missions', 80, 950)
  let y = 1020
  for (const a of board.actions.slice(0, 5)) { if (y > 1680) break
    ctx.fillStyle = '#1c2333'
    ctx.font = '700 40px system-ui, sans-serif'
    y = wrapText(ctx, '• ' + a.title, 80, y, 920, 54)
    ctx.fillStyle = '#5b6478'
    ctx.font = '400 34px system-ui, sans-serif'
    const meta = [a.owner, a.due, a.priority].filter(Boolean).join(' · ')
    if (meta) { ctx.fillText(meta, 110, y + 10); y += 54 }
    y += 30
  }
  ctx.fillStyle = '#5b6478'
  ctx.font = '400 32px system-ui, sans-serif'
  ctx.fillText('Minutes to Missions — minutes-to-missions.netlify.app', 80, 1840)
  const a = document.createElement('a')
  a.href = canvas.toDataURL('image/png')
  a.download = 'minutes-to-missions.png'
  a.click()
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(/\s+/)
  let line = ''
  for (const word of words) {
    const test = line ? line + ' ' + word : word
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y)
      line = word
      y += lineHeight
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, x, y)
  return y + lineHeight
}

function renderHome() {
  app.innerHTML =
    '<h1>Turn meeting notes into missions.</h1>' +
    '<p class="lede">Paste the messy notes from your last meeting. Get a shareable action board — owners, dates, decisions — plus an honest score for whether it could have been an email. <a href="/walkthrough.mp4">Watch the 30-second walkthrough</a>.</p>' +
    '<label class="hint" for="notes">Your meeting notes</label>' +
    '<textarea id="notes" maxlength="20000" placeholder="Paste your meeting notes here… (or drop a .txt/.md file)"></textarea>' +
    '<div class="row"><label class="upload">Upload notes <input type="file" id="upload" accept=".txt,.md,text/plain,text/markdown"></label>' +
    '<span class="hint" id="count">0 / 20,000 characters · Ctrl+Enter to generate · draft auto-saved on this device</span></div>' +
    '<div class="row">' +
    '<div class="tone"><label for="tone">Tone</label><select id="tone">' +
    '<option value="concise">Concise</option><option value="detailed">Detailed</option><option value="playful">Playful</option>' +
    '</select></div>' +
    '<button class="primary" id="generate">Turn into missions</button>' +
    '<button id="sample">Try a sample meeting</button>' +
    '</div>' +
    '<p class="status" id="status" aria-live="polite"></p>' +
    '<div id="board-area"></div>' +
    '<h2>The wall</h2>' +
    '<p class="hint">Boards people chose to publish.</p>' +
    '<div class="wall" id="wall"><p class="empty">Loading…</p></div>'

  const notesEl = document.getElementById('notes')
  const toneEl = document.getElementById('tone')
  const statusEl = document.getElementById('status')
  const boardArea = document.getElementById('board-area')
  const countEl = document.getElementById('count')
  const syncCount = () => { countEl.textContent = notesEl.value.length.toLocaleString() + ' / 20,000 characters · Ctrl+Enter to generate · draft auto-saved on this device'
    try { localStorage.setItem('m2m:draft', notesEl.value) } catch {} }
  try { notesEl.value = localStorage.getItem('m2m:draft') || '' } catch {}
  syncCount(); notesEl.addEventListener('input', syncCount)
  notesEl.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') generate(false) })
  const loadFile = async file => { if (!file) return
    notesEl.value = (await file.text()).slice(0, 20000); syncCount()
    statusEl.textContent = 'Loaded ' + file.name + '. Hit “Turn into missions”.'; statusEl.className = 'status ok' }
  document.getElementById('upload').addEventListener('change', e => loadFile(e.target.files[0]))
  notesEl.addEventListener('dragover', e => e.preventDefault())
  notesEl.addEventListener('drop', e => { e.preventDefault(); loadFile(e.dataTransfer.files[0]) })

  document.getElementById('sample').addEventListener('click', async () => {
    try {
      notesEl.value = await (await fetch('/sample.txt')).text(); syncCount()
      statusEl.textContent = 'Sample loaded. Hit “Turn into missions”.'
      statusEl.className = 'status ok'
    } catch {
      statusEl.textContent = 'Could not load the sample.'
      statusEl.className = 'status error'
    }
  })

  document.getElementById('generate').addEventListener('click', () => generate(false))

  async function generate(isRegenerate) {
    const notes = notesEl.value.trim()
    if (!notes) {
      statusEl.textContent = 'Paste some meeting notes first — or try the sample.'
      statusEl.className = 'status error'
      return
    }
    currentNotes = notes
    statusEl.textContent = isRegenerate ? 'Regenerating…' : 'Reading your notes…'
    statusEl.className = 'status'
    const btn = document.getElementById('generate')
    btn.disabled = true
    try {
      const started = performance.now()
      const data = await api('/api/boards/generate', {
        method: 'POST',
        body: JSON.stringify({ notes, tone: toneEl.value }),
      })
      currentBoard = data.board; applyChecklist(currentBoard)
      const secs = ((performance.now() - started) / 1000).toFixed(1)
      statusEl.textContent = 'Done in ' + secs + 's (' + data.source + ').'
      statusEl.className = 'status ok'
      renderBoardArea()
    } catch (error) {
      statusEl.textContent = error.message
      statusEl.className = 'status error'
    } finally {
      btn.disabled = false
    }
  }

  function renderBoardArea() {
    boardArea.innerHTML = boardHtml(currentBoard, null) +
      '<div class="row">' +
      '<button class="primary" id="publish">Publish to the wall</button>' +
      '<button id="download">Download card (9:16)</button>' +
      '<button id="regenerate">Regenerate</button>' +
      '<button id="edit">Edit board</button>' +
      '<button id="export-md">Export Markdown</button>' +
      '<button id="copy-md">Copy checklist</button>' +
      '</div>' +
      '<p class="status" id="board-status"></p>'
    document.getElementById('download').addEventListener('click', () => downloadCard(currentBoard))
    document.getElementById('export-md').addEventListener('click', () => { readEditsFromDom(); downloadText('missions.md', boardToMarkdown(currentBoard)) })
    document.getElementById('copy-md').addEventListener('click', async () => { readEditsFromDom()
      const st = document.getElementById('board-status')
      try { await navigator.clipboard.writeText(boardToMarkdown(currentBoard)); st.textContent = 'Checklist copied — paste it anywhere.'; st.className = 'status ok' }
      catch { st.textContent = 'Copy failed — use Export Markdown.'; st.className = 'status error' } })
    wireChecklist(currentBoard, null, renderBoardArea)
    document.getElementById('regenerate').addEventListener('click', () => generate(true))
    document.getElementById('edit').addEventListener('click', (e) => {
      editing = !editing
      e.target.textContent = editing ? 'Save edits' : 'Edit board'
      app.querySelectorAll('[data-field="title"], [data-field="owner"], [data-field="due"], [data-field="headline"], [data-field="item"]').forEach(el => {
        el.contentEditable = editing ? 'true' : 'false'
      })
      if (!editing) {
        readEditsFromDom()
        renderBoardArea()
      }
    })
    document.getElementById('publish').addEventListener('click', async () => {
      const boardStatus = document.getElementById('board-status')
      boardStatus.textContent = 'Publishing…'
      boardStatus.className = 'status'
      try {
        const data = await api('/api/boards/publish', {
          method: 'POST',
          body: JSON.stringify({ board: currentBoard }),
        })
        mine[data.id] = data.token
        localStorage.setItem('m2m:mine', JSON.stringify(mine))
        const url = location.origin + data.url
        boardStatus.innerHTML = 'Published! Share it: <a href="' + esc(data.url) + '">' + esc(url) + '</a> ' +
          '<button id="copy">Copy link</button>'
        boardStatus.className = 'status ok'
        document.getElementById('copy').addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(url); boardStatus.textContent = 'Link copied.' } catch { boardStatus.textContent = url }
        })
        loadWall()
      } catch (error) {
        boardStatus.textContent = error.message
        boardStatus.className = 'status error'
      }
    })
  }

  async function loadWall() {
    const wall = document.getElementById('wall')
    try {
      const data = await api('/api/boards/wall')
      if (!data.boards.length) {
        wall.innerHTML = '<p class="empty">No published boards yet — be the first.</p>'
        return
      }
      wall.innerHTML = data.boards.map(b =>
        '<a class="wall-tile" href="/b/' + esc(b.id) + '">' +
        '<strong>' + esc(b.headline) + '</strong>' +
        (b.top_action ? '<div class="top-action">Top action: ' + esc(b.top_action) + '</div>' : '') +
        '<div class="stats">' + b.actions + ' actions · ' + b.views + ' views · email score ' + b.email_score + '/100</div>' +
        '</a>'
      ).join('')
    } catch {
      wall.innerHTML = '<p class="empty">The wall is unavailable right now.</p>'
    }
  }
  loadWall()
}

async function renderShared(id) {
  app.innerHTML = '<p class="status">Opening your board…</p>'
  try {
    const data = await api('/api/boards/get/' + encodeURIComponent(id))
    currentBoard = data.board; applyChecklist(currentBoard, id)
    const token = mine[id]
    app.innerHTML = boardHtml(currentBoard, data.views) +
      '<div class="row">' +
      '<button id="download">Download card (9:16)</button>' +
      '<button id="export-md">Export Markdown</button>' +
      '<a href="/"><button>Make your own board</button></a>' +
      (token ? '<button id="remove">Remove this board</button>' : '') +
      '</div>' +
      '<p class="status" id="board-status"></p>'
    document.getElementById('download').addEventListener('click', () => downloadCard(currentBoard))
    document.getElementById('export-md').addEventListener('click', () => downloadText('missions.md', boardToMarkdown(currentBoard)))
    wireChecklist(currentBoard, id, () => renderShared(id))
    if (token) {
      document.getElementById('remove').addEventListener('click', async () => {
        const boardStatus = document.getElementById('board-status')
        try {
          await api('/api/boards/remove/' + encodeURIComponent(id), {
            method: 'DELETE',
            headers: { Authorization: 'Bearer ' + token },
          })
          delete mine[id]
          localStorage.setItem('m2m:mine', JSON.stringify(mine))
          app.innerHTML = '<h1>Board removed.</h1><p><a href="/">Make a new one →</a></p>'
        } catch (error) {
          boardStatus.textContent = error.message
          boardStatus.className = 'status error'
        }
      })
    }
  } catch (error) {
    app.innerHTML = '<h1>This board no longer exists.</h1><p>' + esc(error.message) + '</p><p><a href="/">Make your own board →</a></p>'
  }
}

const match = location.pathname.match(/^\/b\/([0-9a-f-]{36})$/i)
if (match) renderShared(match[1])
else renderHome()
