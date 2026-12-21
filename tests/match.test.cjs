const test = require('node:test')
const assert = require('node:assert/strict')
const { create, act, validDeck, expire, remaining } = require('../src/match')
function round(read = false) {
  const m = create()
  const run = (kind, t, value, seat) => act(m, { round: m.round, kind, value }, t, seat)
  if (read) run('reading', 0, true)
  run('move', 0, 1)
  return { m, run }
}
test('first arrival pauses once, ties award only a single point', () => {
  const { m, run } = round()
  assert.equal(run('buzz', 600, undefined, 1), true)
  assert.equal(run('buzz', 600, undefined, 0), false)
  assert.equal(remaining(m, 5000), 44400)
  assert.equal(run('correct', 5001, 0), false)
  assert.equal(run('correct', 5001, 1), true)
  assert.equal(run('correct', 5002, 1), false)
  assert.deepEqual(m.scores, [0, 1])
  assert.equal(m.clock, 'stopped')
  assert.equal(run('buzz', 5003, undefined, 0), false)
})
test('only the opponent can try after a miss, and only for the time left', () => {
  const { m, run } = round()
  run('buzz', 20000, undefined, 0)
  run('incorrect', 22000, 0)
  assert.equal(remaining(m, 23000), 24000)
  assert.equal(run('buzz', 23500, undefined, 0), false)
  assert.equal(run('buzz', 24000, undefined, 1), true)
  run('incorrect', 24500, 1)
  assert.equal(m.clock, 'stopped')
  assert.deepEqual(m.scores, [0, 0])
})
test('buzz at the deadline loses even if the timer callback is delayed', () => {
  const { m, run } = round()
  assert.equal(run('buzz', 45000, undefined, 0), false)
  assert.equal(m.clock, 'expired')
  assert.equal(expire(m, 45001), false)
  run('restart', 46000)
  assert.equal(expire(m, 91000), true)
})
test('host pause locks both buzzers and resuming starts only the leftover time', () => {
  const { m, run } = round()
  run('pause', 2000)
  assert.equal(run('buzz', 3000, undefined, 1), false)
  run('start', 8000)
  assert.equal(remaining(m, 10000), 41000)
  run('stop', 10100)
  assert.equal(run('start', 12000), false)
})
test('reading allows an early answer and keeps the full clock until Start', () => {
  const { m, run } = round(true)
  assert.equal(remaining(m, 50000), 45000)
  assert.equal(run('buzz', 50000, undefined, 1), true)
  assert.equal(run('start', 51000), false)
  run('incorrect', 52000, 1)
  assert.equal(m.clock, 'reading')
  run('start', 54000)
  assert.equal(remaining(m, 55000), 44000)
  assert.equal(run('buzz', 56000, undefined, 0), true)
})
test('untimed slides, spectators and delayed events never claim the next question', () => {
  const { m, run } = round()
  const old = { kind: 'buzz', round: m.round }
  assert.equal(run('buzz', 1100, undefined, -1), false)
  assert.equal(run('move', 1150, 2, 0), false)
  run('move', 1200, 2)
  assert.equal(run('buzz', 1300, undefined, 0), false)
  assert.equal(run('restart', 1400), false)
  run('move', 1500, 3)
  assert.equal(act(m, old, 1550, 0), false)
  assert.equal(run('buzz', 1550, undefined, 0), true)
})
test('override limits, reset and clearing an accidental buzz', () => {
  const { m, run } = round()
  const edits = { scores: [2, 0], names: ['Lee', 'Ann'], seeds: [4, 9] }
  assert.equal(run('edit', 0, { ...edits, scores: [4, 0] }), false)
  assert.equal(run('edit', 0, edits), true)
  m.seats = ['a', 'b']
  run('buzz', 20, undefined, 0)
  run('clear', 30)
  assert.equal(m.buzz, null)
  assert.deepEqual(m.tried, [false, false])
  run('start', 50)
  run('buzz', 70, undefined, 0)
  run('correct', 100, 0)
  assert.deepEqual(m.scores, [3, 0])
  run('reset', 200)
  assert.equal(m.slide, 0)
  assert.deepEqual(m.seats, ['a', 'b'])
  assert.deepEqual(m.scores, [0, 0])
  assert.deepEqual(m.names, ['Lee', 'Ann'])
})
test('deck validation and timed first-slide startup', () => {
  const { m, run } = round()
  for (const bad of [
    [null],
    {},
    [],
    [{ statement: ' ', timeMS: 100 }],
    [{ statement: '1', timeMS: -1 }],
    [{ statement: 'ok', timeMS: 1.2 }],
  ])
    assert.equal(validDeck(bad), false)
  assert.ok(validDeck(require('../src/assets/aime.json')))
  assert.equal(run('upload', 20, [{ statement: 'A', timeMS: 13000 }]), true)
  assert.equal(m.clock, 'stopped')
  assert.equal(run('start', 40), true)
  assert.equal(remaining(m, 540), 12500)
})
test('Overleaf conversion preserves escaped percents and math without double wrapping', async () => {
  const { convert } = await import('../src/scripts/convert.mjs')
  const rows = convert('\\item $25\\%$ of $16$? % 4\n\\item Second % $x$\n\\end{enumerate}')
  assert.deepEqual(rows, [
    { statement: '$25\\%$ of $16$?', timeMS: 45000 },
    { statement: 'Answer: $4$', timeMS: 0 },
    { statement: 'Second', timeMS: 45000 },
    { statement: 'Answer: $x$', timeMS: 0 },
  ])
  assert.throws(() => convert('\\item No answer'))
})
