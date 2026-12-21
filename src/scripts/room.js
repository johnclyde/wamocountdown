import { $, esc, icon, math, copy } from './ui.js'
import { describe, outcome } from './steps.mjs'
import { hostControls } from './host.js'

const socket = io({ autoConnect: false })
const qs = new URLSearchParams(location.search)
const local = 'countdown:' + location.pathname
let state,
  entry,
  hosting = false,
  sound = false,
  offset = 0,
  best = Infinity
const tones = ['low', 'high'].map((t) => new Audio('/assets/buzzer' + t + '.mp3'))
const action = (kind, value, id) => {
  if (socket.connected && state) socket.emit('action', { kind, value, id, round: state.match?.round })
}
const host = hostControls(action, note)
let messageTimer
function note(s) {
  $('message').textContent = s
  $('message').hidden = false
  clearTimeout(messageTimer)
  messageTimer = setTimeout(() => ($('message').hidden = true), 4800)
}
function mode(isHost) {
  hosting = isHost
  $('hostMode').ariaPressed = String(isHost)
  $('joinMode').ariaPressed = String(!isHost)
  $('type').textContent = isHost ? 'Host key' : 'Join code'
  $('welcome').textContent = isHost ? 'Set up your room' : 'Ready to play?'
  $('guidance').textContent = isHost
    ? 'Choose a private key to host or reopen this room. Players get a separate join code.'
    : 'Enter the room name and code from your host.'
  $('begin').textContent = isHost ? 'Open room' : 'Join room'
  $('key').value = ''
  $('key').type = isHost ? 'password' : 'text'
  $('key').placeholder = isHost ? 'Keep this key for yourself' : 'Code from host'
  $('error').textContent = ''
}
$('joinMode').onclick = () => mode(false)
$('hostMode').onclick = () => mode(true)
$('practice').onclick = () => {
  const id = crypto.getRandomValues(new Uint32Array(4)).join('')
  connect({ host: true, code: 'PRACTICE-' + id.slice(0, 4), name: 'Coach', key: id })
}
$('entry').onsubmit = (e) => {
  e.preventDefault()
  connect({ host: hosting, code: $('code').value, name: $('nickname').value, key: $('key').value })
}
function connect(fields) {
  entry = fields
  $('enter').disabled = $('practice').disabled = true
  $('error').textContent = ''
  socket.connect()
}
function fail(msg) {
  socket.disconnect()
  sessionStorage.removeItem(local)
  $('enter').disabled = $('practice').disabled = false
  $('error').textContent = msg
  $('landing').hidden = $('editor').hidden = false
  $('session').hidden = $('lobby').hidden = $('arena').hidden = true
  state = null
}
async function sync() {
  best = Infinity
  for (let i = 0; i < 3; i++) {
    const start = Date.now()
    try {
      const time = await (await fetch('/sync?client_time=' + start)).json()
      const elapsed = Date.now() - start
      if (elapsed < best) {
        offset = time.server_time - start - elapsed / 2
        best = elapsed
      }
    } catch {
      return
    }
  }
}
socket.on('connect', () => {
  sync()
  socket.emit('join', entry, (res) => {
    if (res.error) return fail(res.error)
    sessionStorage.setItem(local, JSON.stringify(Object.assign(entry, res)))
    $('connection').textContent = 'Connected'
    document.body.classList.remove('offline')
  })
})
socket.on('connect_error', () => {
  if (!state) fail('Could not reach the room. Check your connection and try again.')
})
socket.on('removed', () => fail('Your host ended your visit. Join again to request access.'))
socket.on('disconnect', () => {
  if (!state) return
  $('connection').textContent = 'Reconnecting…'
  document.body.classList.add('offline')
  $('buzz').disabled = true
})
socket.on('notice', note)
$('leave').onclick = () => {
  sessionStorage.removeItem(local)
  location.assign('/')
}
$('wide').onclick = () => {
  const focus = document.body.classList.toggle('focus')
  $('wide').ariaPressed = String(focus)
}
$('sound').onclick = () => {
  sound = !sound
  $('sound').ariaPressed = String(sound)
  $('sound').ariaLabel = $('sound').title = sound ? 'Mute buzzer sounds' : 'Enable buzzer sounds'
  $('sound').innerHTML = icon(sound ? 'sound' : 'mute')
  if (sound)
    for (const t of tones) {
      t.play()
        .then(() => {
          t.pause()
          t.currentTime = 0
        })
        .catch(() => {})
    }
}
$('share').onclick = async () => {
  const url = new URL('/play', location.origin)
  url.searchParams.set('room', state.code)
  url.hash = new URLSearchParams({ key: state.pin })
  if (await copy(url.href, $('link'))) note('Player invite copied. Open it on a separate device or tab.')
}
function score(m) {
  $('score').innerHTML = m.labels
    .map((label, i) => {
      const info = m.seats[i] ? (m.online[i] ? 'Seed ' + m.seeds[i] : 'Offline') : 'Open seat'
      return (
        '<section class="team t' +
        i +
        (m.buzz === i ? ' active' : '') +
        '"><div><small>' +
        esc(info) +
        (state.seat === i ? ' · You' : '') +
        '</small><strong>' +
        esc(label) +
        '</strong></div><div class="points"><b>' +
        m.scores[i] +
        '</b><span aria-hidden="true">' +
        [0, 1, 2].map((n) => '<i class="' + (m.scores[i] > n ? 'filled' : '') + '"></i>').join('') +
        '</span></div></section>'
      )
    })
    .join('')
}
function standings(m) {
  const showing = m.scoreView
  $('standings').hidden = !showing
  $('stage').hidden = $('news').hidden = $('score').hidden = showing
  if (!showing) return
  const name = m.question.timeMS
    ? describe(m.question, m.number).title.toLowerCase()
    : 'problem ' + m.number
  $('scoreHeading').textContent =
    m.scores.includes(3) || m.slide === m.total - 1 ? 'Final score' : 'Score after ' + name
  for (const [i, side] of ['left', 'right'].entries()) {
    $(side + 'Name').textContent = m.labels[i]
    $(side + 'Points').textContent = m.scores[i]
  }
  $('outcome').textContent = outcome(m)
}
function open(m) {
  return ['running', 'reading'].includes(m.clock) && m.buzz === null
}
function canBuzz() {
  const m = state?.match
  return socket.connected && state?.seat >= 0 && m && open(m) && !m.tried[state.seat] && remaining(m) > 0
}
function buzz() {
  if (canBuzz() && !$('buzz').disabled) {
    $('buzz').disabled = true
    action('buzz')
  }
}
$('buzz').onpointerdown = (e) => {
  if (e.isPrimary && e.button === 0) buzz()
}
$('buzz').onclick = (e) => {
  if (e.detail === 0) buzz()
}
document.addEventListener('keydown', (e) => {
  if (
    e.repeat ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    !state?.match ||
    e.target.matches('input,textarea,select,[contenteditable]')
  )
    return
  if (state.host) return host.keys(e)
  if (e.code === 'Space' && !e.target.closest('button:not(#buzz)')) {
    e.preventDefault()
    buzz()
  }
})
function news(m) {
  const n = $('news')
  const who = m.buzz
  n.className = 'notice row'
  const winner = m.scores.indexOf(3)
  let msg = ''
  if (who !== null) {
    msg = m.labels[who] + ' buzzed first'
    n.classList.add('called', 't' + who)
  } else if (m.ruling?.correct) {
    msg = winner >= 0 ? m.labels[winner] + ' wins the match' : m.labels[m.ruling.seat] + ' earns a point'
    n.classList.add('won')
  } else if (m.tried.every(Boolean)) msg = 'Both players have answered'
  else if (m.clock === 'expired') msg = 'Time’s up'
  else if (m.clock === 'paused') msg = 'Clock paused'
  else if (m.ruling && open(m)) msg = m.labels[1 - m.ruling.seat] + ' can still buzz'
  else if (open(m)) msg = m.clock === 'reading' ? 'Reading period · Buzzers open' : 'Buzzers open'
  else if (!m.question.timeMS) {
    if (m.scores.includes(3) || describe(m.question, m.number).type === 'answer') msg = outcome(m)
    else msg = m.number ? 'Break between problems' : 'First to three points wins'
  } else msg = 'Buzzers closed'
  n.innerHTML =
    '<strong>' +
    icon(who !== null ? 'bolt' : n.classList.contains('won') ? 'yes' : 'slides') +
    esc(msg) +
    '</strong>'
  if (state.host && m.tried.some(Boolean)) {
    n.insertAdjacentHTML(
      'beforeend',
      '<div class="row end"><button id="clear" title="Clear buzzers">Clear</button>' +
        (who === null
          ? ''
          : '<button id="incorrect">' +
            icon('no') +
            'Incorrect</button><button id="correct">' +
            icon('yes') +
            'Correct</button>') +
        '</div>',
    )
    $('clear').onclick = () => host.ask('Clear attempts for both players?', 'clear')
    if (who !== null) for (const k of ['correct', 'incorrect']) $(k).onclick = () => action(k, who)
  }
}
function remaining(m) {
  return Math.max(0, m.left - (m.clock === 'running' ? Date.now() + offset - m.start : 0))
}
function tick() {
  const m = state?.match
  if (!m) return
  const t = remaining(m)
  const text = m.question.timeMS ? (Math.ceil(t / 100) / 10).toFixed(1) : '—'
  if ($('clock').textContent !== text) $('clock').textContent = text
  $('progress').style.width = m.question.timeMS
    ? Math.min(100, (t / m.question.timeMS) * 100) + '%'
    : '0'
  $('clock').parentElement.classList.toggle('urgent', t <= 5000 && m.clock === 'running')
  if (!t) $('buzz').disabled = true
}
setInterval(tick, 50)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state) {
    sync()
    tick()
  }
})
socket.on('state', (s) => {
  const old = state?.match,
    m = s.match
  state = s
  if (!Number.isFinite(best)) offset = s.now - Date.now()
  $('landing').hidden = $('editor').hidden = true
  $('session').hidden = false
  $('lobby').hidden = s.admitted
  $('arena').hidden = !s.admitted
  $('lobbyname').textContent = s.code + ' · ' + s.name
  document.title = s.code + ' · Countdown'
  if (!m) return
  $('roomname').textContent = s.code
  $('role').textContent = s.host ? 'Host' : s.seat < 0 ? 'Spectator' : 'Player ' + (s.seat + 1)
  $('invite').hidden = $('hostPanel').hidden = $('hostControls').hidden = !s.host
  $('arena').classList.toggle('guest', !s.host)
  $('player').hidden = s.seat < 0 || m.scoreView || !m.question.timeMS
  $('buzz').disabled = !canBuzz()
  $('buzz').className = 't' + s.seat
  $('buzz').querySelector('span').textContent = canBuzz()
    ? 'Buzz in'
    : m.buzz === s.seat
      ? 'Your answer'
      : m.tried[s.seat]
        ? 'Attempt used'
        : 'Buzzer locked'
  if (!old || m.question.statement !== old.question.statement) {
    math($('problem'), m.question.statement)
    $('problem').classList.toggle('long', m.question.statement.length > 145)
  }
  if (sound && old && m.buzz !== null && m.buzz !== old.buzz) tones[m.buzz].play().catch(() => {})
  $('clock').parentElement.hidden = !m.question.timeMS
  $('questionNo').textContent = describe(m.question, m.number).title
  $('part').textContent = 'Slide ' + (m.slide + 1) + ' of ' + m.total
  $('clockState').textContent =
    m.buzz !== null
      ? 'Answering'
      : !m.question.timeMS
        ? 'Untimed'
        : {
            reading: 'Reading',
            paused: 'Paused',
            running: 'Remaining',
            stopped: m.left ? 'Ready' : 'Finished',
            expired: 'Time’s up',
          }[m.clock]
  score(m)
  standings(m)
  tick()
  news(m)
  if (s.host) host.render(s)
})
mode(location.pathname === '/admin')
const saved = JSON.parse(sessionStorage.getItem(local) || 'null')
if (qs.has('room')) {
  $('code').value = qs.get('room')
  $('nickname').value = qs.get('name') || ''
  $('key').value = qs.get('key') || new URLSearchParams(location.hash.slice(1)).get('key') || ''
  if ($('nickname').value && $('key').value) $('entry').requestSubmit()
  history.replaceState(null, '', location.pathname)
} else if (saved) connect(saved)
