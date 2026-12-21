import { $, icon, esc, math, parse, download, copy } from './ui.js'
import { describe, destination, forward } from './steps.mjs'
export function hostControls(action, note) {
  let live,
    pending,
    hide = false,
    editKey,
    deckKey
  const board = () => live.match
  const panel = (page) => {
    for (const tab of document.querySelectorAll('[data-page]')) {
      const active = tab.dataset.page === page
      tab.ariaPressed = String(active)
      $(tab.dataset.page).hidden = !active
    }
  }
  for (const tab of document.querySelectorAll('[data-page]')) tab.onclick = () => panel(tab.dataset.page)
  panel('people')
  function cancel() {
    if (!pending) return
    const prev = pending.prev
    pending = null
    $('confirm').hidden = true
    prev?.focus({ preventScroll: true })
  }
  function ask(text, kind, value, id, label = 'Confirm') {
    $('accept').textContent = label
    const prev = pending?.prev || document.activeElement
    pending = { kind, value, id, prev }
    $('prompt').textContent = text
    $('confirm').hidden = false
    $('accept').focus({ preventScroll: true })
    $('confirm').scrollIntoView({ block: 'nearest' })
  }
  $('cancel').onclick = cancel
  $('accept').onclick = () => {
    if (!pending) return
    const { kind, value, id } = pending
    cancel()
    if (kind === 'upload') $('imports').hidden = true
    action(kind, value, id)
  }
  function move(i) {
    const m = board()
    if (i === m.slide && m.scoreView) return action('scoreView', false)
    const step = destination(m, i)
    if (!step || i === m.slide) return
    const warning =
      m.buzz !== null
        ? ' This ends the current answer.'
        : ['running', 'paused', 'reading'].includes(m.clock)
          ? ' This ends the current problem.'
          : ''
    ask(step.prompt + warning, 'move', i, undefined, step.label)
  }
  $('back').onclick = () => (board().scoreView ? action('scoreView', false) : move(board().slide - 1))
  $('next').onclick = () => {
    const m = board(),
      step = forward(m)
    if (step.disabled) return
    if (step.kind === 'score') {
      cancel()
      return action('scoreView', true)
    }
    if (step.kind === 'reset')
      return ask(
        'Start a new match with these players and clear both scores?',
        'reset',
        undefined,
        undefined,
        'New match',
      )
    move(m.slide + 1)
  }
  $('restart').onclick = () => ask('Reset the timer and open both buzzers?', 'restart')
  $('stop').onclick = () => ask('End the timer and close both buzzers?', 'stop')
  $('pause').onclick = () => action(board().clock === 'running' ? 'pause' : 'start')
  $('waiting').onchange = (e) => action('waiting', e.target.checked)
  $('reading').onchange = (e) => action('reading', e.target.checked)
  $('hide').onclick = () => {
    hide = !hide
    roster()
  }
  $('resetScores').onclick = () => ask('Reset both scores to zero?', 'resetScores')
  $('reset').onclick = () => ask('Clear scores and buzzes and return to slide one?', 'reset')
  function keys(e) {
    if (pending) {
      if (e.key === 'Escape') {
        cancel()
        e.preventDefault()
      }
      if (e.key === 'Enter' && e.target === $('accept')) {
        e.preventDefault()
        $('accept').click()
      }
      return
    }
    const b = { ArrowRight: 'next', ArrowLeft: 'back' }[e.key]
    if (b) {
      e.preventDefault()
      $(b).click()
    }
  }
  function roster() {
    $('hide').textContent = hide ? 'Show viewers' : 'Hide viewers'
    const { people, match: m } = live
    const waiting = people.filter((p) => !p.admitted)
    const ready = people.filter((p) => p.admitted && !p.host)
    const rows = ready.filter((p) => !hide || m.seats.includes(p.id))
    $('count').textContent = waiting.length || ready.length || ''
    $('count').classList.toggle('hot', !!waiting.length)
    const list = $('roster')
    const btn = (kind, p, label, style = '', value = '') =>
      '<button class="' +
      style +
      '" data-kind="' +
      kind +
      '" data-id="' +
      p.id +
      '" data-seat="' +
      value +
      '" aria-label="' +
      esc(label + ' ' + p.name) +
      '">' +
      esc(label) +
      '</button>'
    const name = (p) => '<strong>' + esc(p.name) + '</strong>'
    let html = ''
    if (waiting.length) {
      html += '<small>Waiting · ' + waiting.length + '</small>'
      for (const p of waiting)
        html +=
          '<div class="row guestrow">' +
          name(p) +
          '<div class="end row">' +
          btn('remove', p, 'Deny') +
          btn('admit', p, 'Admit', 'primary') +
          '</div></div>'
    }
    html += '<small>Competitors</small>'
    for (const i of [0, 1]) {
      const p = people.find((p) => p.id === m.seats[i])
      html +=
        '<div class="row seat t' +
        i +
        '"><b>' +
        (i + 1) +
        '</b>' +
        (p
          ? name(p) + (p.online ? '' : ' <em>Offline</em>') + btn('seat', p, 'Unseat', 'plain end', -1)
          : '<span class="muted">Seat open</span>') +
        '</div>'
    }
    if (!ready.length && !waiting.length)
      html +=
        '<p class="tip">Share the invite with both players. Admit them here, then choose who sits in each seat.</p>'
    if (!hide) {
      const spectators = rows.filter((p) => !m.seats.includes(p.id))
      if (spectators.length) html += '<small>Viewers · ' + spectators.length + '</small>'
      for (const p of spectators)
        html +=
          '<div class="viewer">' +
          name(p) +
          '<div class="row">' +
          btn('seat', p, 'Seat 1', '', 0) +
          btn('seat', p, 'Seat 2', '', 1) +
          btn('remove', p, 'Remove', 'plain end') +
          '</div></div>'
    }
    html +=
      '<small>Hosting</small><div class="hosts">' +
      people
        .filter((p) => p.host)
        .map((p) => esc(p.name))
        .join(', ') +
      '</div>'
    if (list.innerHTML !== html) list.innerHTML = html
  }
  $('roster').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { kind, id, seat } = b.dataset
    const p = live.people.find((p) => p.id === id)
    if (!p) return
    if (kind === 'remove' && p.admitted)
      return ask('Remove ' + p.name + ' from the room?', kind, null, id)
    if (kind === 'seat' && board().seats[Number(seat)])
      return ask(
        'Move the current player to the audience and seat ' + p.name + '?',
        kind,
        Number(seat),
        id,
      )
    action(kind, Number(seat), id)
  }
  function slides() {
    const m = board()
    const key = JSON.stringify(m.deck)
    if (key !== deckKey) {
      deckKey = key
      $('deck').replaceChildren()
      m.deck.forEach((q, i) => {
        const b = document.createElement('button')
        b.className = 'slide'
        b.innerHTML =
          '<b>' +
          (i + 1) +
          '</b><span class="math"></span><em>' +
          (q.timeMS ? q.timeMS / 1000 + 's' : '—') +
          '</em>'
        math(b.children[1], q.statement)
        b.onclick = () => move(i)
        $('deck').append(b)
      })
    }
    Array.from($('deck').children).forEach((b, i) => {
      b.disabled = i === m.slide && !m.scoreView
    })
  }
  function load(text) {
    try {
      const rows = parse(text)
      ask(
        'Replace the deck with ' + rows.length + ' slides and stop the timer? Scores stay.',
        'upload',
        rows,
      )
    } catch (e) {
      note(e instanceof SyntaxError ? 'Check the JSON format and try again.' : e.message)
    }
  }
  $('import').onclick = () => ($('imports').hidden = !$('imports').hidden)
  $('use').onclick = () => load($('json').value)
  $('aime').onclick = async () => {
    try {
      load(await (await fetch('/assets/aime.json')).text())
    } catch {
      note('Could not load the example. Try again.')
    }
  }
  $('upload').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 1500000) return note('Choose a smaller deck.')
    load(await file.text())
  }
  $('download').onclick = () => download(board().deck)
  $('copy').onclick = async () => {
    if (await copy(JSON.stringify(board().deck), $('copyText'))) note('Slide JSON copied.')
  }
  function setup() {
    const m = board()
    const key = JSON.stringify([m.names, m.seeds, m.scores])
    if (key === editKey) return
    editKey = key
    $('fields').innerHTML = [0, 1]
      .map(
        (i) =>
          '<fieldset><legend>Player ' +
          (i + 1) +
          '</legend><label>Name<input id="name' +
          i +
          '" placeholder="Use seat name" maxlength="40" value="' +
          esc(m.names[i]) +
          '"></label><label>Seed<input id="seed' +
          i +
          '" type="number" min="1" max="12" required value="' +
          m.seeds[i] +
          '"></label><label>Score<input id="score' +
          i +
          '" type="number" min="0" max="3" required value="' +
          m.scores[i] +
          '"></label></fieldset>',
      )
      .join('')
  }
  $('edit').onsubmit = (e) => {
    e.preventDefault()
    const names = [0, 1].map((i) => $('name' + i).value)
    const seeds = [0, 1].map((i) => $('seed' + i).valueAsNumber)
    const scores = [0, 1].map((i) => $('score' + i).valueAsNumber)
    ask('Save player names, seeds and scores?', 'edit', { names, seeds, scores })
  }
  function render(data) {
    const m = data.match
    if (
      live &&
      ['round', 'buzz', 'clock', 'scores', 'seats', 'ruling', 'reading'].some(
        (k) => JSON.stringify(board()[k]) !== JSON.stringify(m[k]),
      )
    )
      cancel()
    live = data
    $('pin').textContent = data.pin
    const step = forward(m)
    const prev = m.scoreView
      ? 'Back to ' + (m.question.timeMS ? 'problem' : 'answer')
      : m.slide
        ? 'Back to ' +
          describe(m.deck[m.slide - 1], m.number - Number(!!m.question.timeMS)).title.toLowerCase()
        : 'Back'
    $('back').disabled = !m.scoreView && m.slide === 0
    $('back').ariaLabel = prev
    $('back').title = prev + ' (←)'
    $('next').disabled = !!step.disabled
    $('nextLabel').textContent = step.label
    $('next').title = step.label + ' (→)'
    for (const id of ['restart', 'stop', 'pause']) $(id).hidden = m.scoreView || !m.question.timeMS
    $('waiting').checked = live.waiting
    $('reading').checked = m.reading
    $('restart').disabled = !m.question.timeMS || m.buzz !== null
    $('stop').disabled = m.buzz !== null || m.clock === 'stopped' || m.clock === 'expired'
    $('pause').disabled = m.buzz !== null || !m.left
    const ticking = m.clock === 'running'
    $('pause').innerHTML =
      icon(ticking ? 'pause' : 'play') +
      (ticking ? 'Pause' : m.clock === 'paused' ? 'Resume' : 'Start clock')
    roster()
    slides()
    setup()
  }
  return { render, keys, ask }
}
