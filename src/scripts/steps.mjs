// Count problems, not title cards and solutions. Keep numbering written by the author.
export function describe(row, count) {
  if (row.timeMS) {
    const number = row.statement.match(/^\s*==\s*(?:problem|question)\s+(\d+[a-z]?)\s*==/i)?.[1] ?? count
    return { type: 'problem', title: 'Problem ' + number }
  }
  if (/^\s*(?:==\s*|\[b\]\s*)?(?:answer|solution)\b/i.test(row.statement))
    return { type: 'answer', title: 'Answer' }
  return { type: 'card', title: count ? 'Intermission' : 'Opening' }
}

export function destination(m, i) {
  const row = m.deck[i]
  if (!row) return null
  const count = m.deck.slice(0, i + 1).filter((q) => q.timeMS).length
  const target = describe(row, count)
  if (target.type === 'problem') {
    const name = target.title.toLowerCase()
    const seconds = row.timeMS / 1000
    const label = (m.reading ? 'Read ' : 'Start ') + name
    const prompt = m.reading
      ? 'Open ' + name + ' for reading? Players can buzz before the clock starts.'
      : 'Start ' +
        name +
        ' with ' +
        seconds +
        (seconds === 1 ? ' second' : ' seconds') +
        ' on the clock?'
    return { label, prompt }
  }
  if (target.type === 'answer') {
    const problem = describe(m.deck[i - 1] ?? row, count)
    const suffix = problem.type === 'problem' ? ' to ' + problem.title.toLowerCase() : ''
    return { label: 'Show answer', prompt: 'Show the answer' + suffix + '?' }
  }
  const label = i === 0 ? 'Show opening' : 'Show intermission'
  return { label, prompt: label + ' to everyone?' }
}

export function forward(m) {
  const next = m.deck[m.slide + 1]
  const finished = m.left === 0 && m.buzz === null && ['expired', 'stopped'].includes(m.clock)
  const current = describe(m.question, m.number)
  const answerNext = next && describe(next, m.number).type === 'answer'
  const scoreDue = current.type === 'answer' || (current.type === 'problem' && !answerNext)
  if (!m.scoreView && scoreDue && finished) return { kind: 'score', label: 'Show score' }
  if (m.scoreView && (m.scores.includes(3) || !next)) return { kind: 'reset', label: 'New match' }
  if (next) return { kind: 'move', ...destination(m, m.slide + 1) }
  if (current.type === 'problem') return { kind: 'score', label: 'Show score', disabled: !finished }
  return { kind: 'reset', label: 'New match' }
}

export function outcome(m) {
  const [a, b] = m.scores
  const final = a === 3 || b === 3 || m.slide === m.total - 1
  const leader = m.labels[a > b ? 0 : 1]
  const gap = Math.abs(a - b)
  if (!gap) return final ? 'Round ends in a tie' : 'Tied game'
  if (Math.max(a, b) === 3) return leader + ' wins the match'
  if (final) return leader + ' finishes ahead'
  return leader + ' leads by ' + gap + (gap === 1 ? ' point' : ' points')
}
