// Pure board helpers shared by the browser UI and unit tests.
export function boardToMarkdown(board) {
  const lines = ['# ' + board.headline, '',
    'Could this meeting have been an email? **' + board.emailScore + '/100** — ' + board.emailLine, '',
    '## Missions']
  for (const a of board.actions) {
    const meta = [a.owner && '@' + a.owner, a.due && 'due ' + a.due, a.priority].filter(Boolean).join(' · ')
    lines.push('- [' + (a.status === 'done' ? 'x' : ' ') + '] ' + a.title + (meta ? ' (' + meta + ')' : ''))
  }
  if (board.decisions.length) lines.push('', '## Decisions', ...board.decisions.map(d => '- ' + d))
  if (board.risks.length) lines.push('', '## Risks', ...board.risks.map(r => '- ' + r))
  lines.push('', '_Made with Minutes to Missions — minutes-to-missions.netlify.app_')
  return lines.join('\n')
}
export function progressOf(board) {
  const total = board.actions.length
  const done = board.actions.filter(a => a.status === 'done').length
  return { done, total, pct: total ? Math.round(done / total * 100) : 0 }
}
export function boardKey(board, id) {
  return 'm2m:check:' + (id || board.headline.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80))
}
