const { randomBytes, randomInt } = require('node:crypto')
const { create, act, expire } = require('./match')
const token = () => randomBytes(24).toString('hex')
const clean = (value) => (typeof value === 'string' ? value.trim() : '')
function newRoom(code, key) {
  return {
    code,
    key,
    pin: String(randomInt(100000, 1000000)),
    match: create(),
    waiting: true,
    people: new Map(),
    timer: null,
    cleanup: null,
  }
}
function state(r, person) {
  const { deck, ...match } = r.match
  const seat = match.seats.indexOf(person.id)
  const labels = match.names.map(
    (n, i) => n || r.people.get(match.seats[i])?.name || 'Player ' + (i + 1),
  )
  const visible = {
    ...match,
    labels,
    online: match.seats.map((id) => !!r.people.get(id)?.socket),
    question: deck[match.slide],
    total: deck.length,
    number: deck.slice(0, match.slide + 1).filter((s) => s.timeMS > 0).length,
  }
  const own = {
    code: r.code,
    host: person.host,
    admitted: person.admitted,
    seat,
    now: Date.now(),
    name: person.name,
  }
  if (!person.host) return person.admitted ? { ...own, match: visible } : own
  const people = Array.from(r.people.values())
    .filter((p) => p.socket || match.seats.includes(p.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      admitted: p.admitted,
      host: p.host,
      online: !!p.socket,
    }))
  return { ...own, match: { ...visible, deck }, people, pin: r.pin, waiting: r.waiting }
}
function send(r) {
  clearTimeout(r.timer)
  const m = r.match
  const now = Date.now()
  expire(m, now)
  if (m.clock === 'running') {
    r.timer = setTimeout(() => send(r), Math.max(1, m.start + m.left - now))
    r.timer.unref()
  }
  for (const p of r.people.values()) if (p.socket) p.socket.emit('state', state(r, p))
}
function staff(r, c) {
  const m = r.match
  if (c.kind === 'waiting') {
    r.waiting = !!c.value
    if (!r.waiting) for (const p of r.people.values()) p.admitted = true
    return true
  }
  if (!['admit', 'remove', 'seat'].includes(c.kind)) return act(m, c, Date.now())
  const p = r.people.get(c.id)
  if (!p || p.host) return false
  if (c.kind === 'admit') {
    p.admitted = true
    return true
  }
  const old = m.seats.indexOf(p.id)
  if (
    c.kind === 'seat' &&
    (!p.admitted || ![-1, 0, 1].includes(c.value) || (!p.socket && c.value !== -1))
  )
    return false
  if (m.buzz !== null && (m.buzz === old || (c.kind === 'seat' && c.value === m.buzz))) return false
  if (old >= 0) m.seats[old] = null
  if (c.kind === 'remove') {
    r.people.delete(p.id)
    p.socket?.emit('removed')
    p.socket?.disconnect(true)
  } else if (c.value >= 0) m.seats[c.value] = p.id
  return true
}
function attach(io) {
  const rooms = new Map()
  io.on('connection', (socket) => {
    let r, person
    socket.on('join', (data, reply) => {
      if (typeof reply !== 'function' || person) return
      const code = clean(data?.code).toUpperCase(),
        key = clean(data?.key),
        name = clean(data?.name)
      const host = data?.host === true
      if (!/^[A-Z0-9-]{1,24}$/.test(code))
        return reply({ error: 'Use letters, digits or hyphens in the room name.' })
      if (!name || name.length > 40 || !key || key.length > 160)
        return reply({ error: 'Enter your name and the room key.' })
      if (!rooms.has(code) && host) rooms.set(code, newRoom(code, key))
      const room = rooms.get(code)
      if (!room) return reply({ error: 'That room is closed. Check the room name with your host.' })
      if (key !== (host ? room.key : room.pin))
        return reply({
          error: host
            ? 'This room already has a host. Check the host key or use a different room name.'
            : 'Check the join code on the host screen.',
        })
      r = room
      const prior = r.people.get(data.id)
      if (prior && !prior.socket && prior.host === host && prior.resume === data.resume) person = prior
      else person = { id: token(), resume: token(), admitted: host || !r.waiting, host }
      clearTimeout(person.cleanup)
      clearTimeout(r.cleanup)
      Object.assign(person, { socket, name })
      r.people.set(person.id, person)
      reply({ id: person.id, resume: person.resume })
      send(r)
    })
    socket.on('action', (cmd) => {
      if (!person || person.socket !== socket || !person.admitted || !cmd || !r.people.has(person.id))
        return
      let changed = false
      if (person.host) changed = staff(r, cmd)
      else if (cmd.kind === 'buzz')
        changed = act(r.match, cmd, Date.now(), r.match.seats.indexOf(person.id))
      if (changed) send(r)
      else {
        if (person.host)
          socket.emit(
            'notice',
            'The round changed or a ruling is pending. Check the board and try again.',
          )
        socket.emit('state', state(r, person))
      }
    })
    socket.on('disconnect', () => {
      if (!person || person.socket !== socket) return
      person.socket = null
      person.cleanup = setTimeout(() => {
        if (!person.socket && !r.match.seats.includes(person.id)) r.people.delete(person.id)
      }, 60000)
      person.cleanup.unref()
      if (![...r.people.values()].some((p) => p.socket)) {
        r.cleanup = setTimeout(() => {
          clearTimeout(r.timer)
          rooms.delete(r.code)
        }, 30 * 60000)
        r.cleanup.unref()
      }
      send(r)
    })
  })
}
module.exports = { attach }
