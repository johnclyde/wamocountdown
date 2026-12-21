// Server clock and match rules. All event times are in milliseconds.
const practice = [
  { statement: 'Countdown round', timeMS: 0 },
  { statement: 'If $3x + 7 = 43$, what is the value of $x^2$?', timeMS: 45000 },
  { statement: 'Answer: $144$', timeMS: 0 },
  {
    statement: 'A rectangle has area $84$ and perimeter $38$. How long is its longer side?',
    timeMS: 45000,
  },
  { statement: 'Answer: $12$', timeMS: 0 },
  { statement: 'What is the units digit of $7^{2026}$?', timeMS: 45000 },
  { statement: 'Answer: $9$', timeMS: 0 },
  {
    statement: 'A circle has circumference $10\\pi$. What is its area in terms of $\\pi$?',
    timeMS: 45000,
  },
  { statement: 'Answer: $25\\pi$', timeMS: 0 },
  {
    statement: 'How many ways can five runners finish first, second and third if there are no ties?',
    timeMS: 45000,
  },
  { statement: 'Answer: $60$', timeMS: 0 },
]
function validDeck(rows) {
  return (
    Array.isArray(rows) &&
    rows.length > 0 &&
    rows.length <= 300 &&
    rows.every(
      (q) =>
        q &&
        typeof q.statement === 'string' &&
        q.statement.trim().length > 0 &&
        q.statement.length <= 12000 &&
        Number.isInteger(q.timeMS) &&
        q.timeMS >= 0 &&
        q.timeMS <= 3600000,
    ) &&
    JSON.stringify(rows).length < 300000
  )
}
function create() {
  return {
    deck: practice,
    slide: 0,
    scoreView: false,
    round: 0,
    clock: 'stopped',
    left: 0,
    start: 0,
    reading: false,
    scores: [0, 0],
    names: ['', ''],
    seeds: [1, 2],
    seats: [null, null],
    tried: [false, false],
    buzz: null,
    ruling: null,
  }
}
function remaining(m, now) {
  return Math.max(0, m.left - (m.clock === 'running' ? now - m.start : 0))
}
function expire(m, now) {
  if (m.clock !== 'running' || remaining(m, now) > 0) return false
  m.left = 0
  m.clock = 'expired'
  return true
}
function setSlide(m, i, now, mode) {
  const duration = m.deck[i].timeMS
  Object.assign(m, {
    slide: i,
    scoreView: false,
    round: m.round + 1,
    buzz: null,
    tried: [false, false],
    ruling: null,
    start: now,
    left: duration,
    clock: duration ? mode : 'stopped',
  })
}
function resume(m, now) {
  m.start = now
  m.clock = m.clock === 'reading' ? 'reading' : 'running'
}
function act(m, cmd, now, seat = null) {
  if (!cmd || cmd.round !== m.round) return false
  expire(m, now)
  const { kind, value } = cmd
  // First server arrival reserves the floor. A late or repeated packet cannot
  // change the clock, mark a second attempt, or award a second point.
  if (kind === 'buzz') {
    if (
      ![0, 1].includes(seat) ||
      m.buzz !== null ||
      m.tried[seat] ||
      !['running', 'reading'].includes(m.clock)
    )
      return false
    m.left = remaining(m, now)
    if (m.clock === 'running') m.clock = 'paused'
    m.tried[seat] = true
    m.buzz = seat
    m.ruling = null
    return true
  }
  if (seat !== null) return false
  // The score is a shared intermission, never an extra row in an exported deck.
  if (m.scoreView && ['start', 'read', 'restart', 'clear'].includes(kind)) return false
  switch (kind) {
    case 'scoreView':
      if (
        typeof value !== 'boolean' ||
        m.scoreView === value ||
        m.buzz !== null ||
        m.left !== 0 ||
        !['stopped', 'expired'].includes(m.clock)
      )
        return false
      m.scoreView = value
      m.round++
      break
    case 'move':
      if (!Number.isInteger(value) || !m.deck[value] || value === m.slide) return false
      setSlide(m, value, now, m.reading ? 'reading' : 'running')
      break
    case 'upload':
      if (!validDeck(value)) return false
      m.deck = value.map(({ statement, timeMS }) => ({ statement, timeMS }))
      setSlide(m, 0, now, 'stopped')
      break
    case 'reading':
      m.reading = !!value
      break
    case 'read':
    case 'restart':
      if (!m.deck[m.slide].timeMS || m.buzz !== null) return false
      setSlide(m, m.slide, now, kind === 'read' ? 'reading' : 'running')
      break
    case 'start':
      if (m.buzz !== null || !['paused', 'reading', 'stopped'].includes(m.clock) || !m.left) return false
      m.clock = 'running'
      m.start = now
      break
    case 'pause':
      if (m.clock !== 'running') return false
      m.left = remaining(m, now)
      m.clock = 'paused'
      break
    case 'stop':
      if (m.buzz !== null || m.clock === 'stopped') return false
      m.clock = 'stopped'
      m.left = 0
      break
    case 'clear':
      m.buzz = null
      m.tried = [false, false]
      m.ruling = null
      m.round++
      break
    case 'correct':
    case 'incorrect': {
      const who = m.buzz
      if (who === null || who !== value) return false
      m.buzz = null
      m.ruling = { seat: who, correct: kind === 'correct' }
      if (kind === 'correct') m.scores[who] = Math.min(3, m.scores[who] + 1)
      if (kind === 'correct' || m.tried.every(Boolean)) {
        m.clock = 'stopped'
        m.left = 0
      } else resume(m, now)
      break
    }
    case 'reset':
      m.scores = [0, 0]
      setSlide(m, 0, now, 'stopped')
      break
    case 'resetScores':
      m.scores = [0, 0]
      m.ruling = null
      break
    case 'edit':
      if (
        !value ||
        !['names', 'seeds', 'scores'].every((k) => Array.isArray(value[k]) && value[k].length === 2)
      )
        return false
      if (
        !value.names.every((v) => typeof v === 'string' && v.length <= 40) ||
        !value.seeds.every((v) => Number.isInteger(v) && v >= 1 && v <= 12) ||
        !value.scores.every((v) => Number.isInteger(v) && v >= 0 && v <= 3)
      )
        return false
      m.scores = value.scores
      m.names = value.names.map((v) => v.trim())
      m.seeds = value.seeds
      m.ruling = null
      break
    default:
      return false
  }
  return true
}
module.exports = { create, act, remaining, expire, validDeck, practice }
