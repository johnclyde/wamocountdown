const paths = {
  right: 'M5 12h14m-7-7 7 7-7 7',
  left: 'M19 12H5m7-7-7 7 7 7',
  users:
    'M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M13 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0m4-3q6 3 0 6m1 4q4 1 3 6',
  slides: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  tune: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  play: 'M7 4v16l13-8z',
  pause: 'M8 5v14M16 5v14',
  stop: 'M5 5h14v14H5z',
  reset: 'M3 4v6h6M4 10a8.5 8.5 0 1 1 .5 6',
  yes: 'M4 12l5 5L20 6',
  no: 'M6 6l12 12M6 18 18 6',
  copy: 'M9 8h11v13H9zM15 5V3H4v13h2',
  exit: 'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
  bolt: 'M14 2 4 14h7l-1 8 10-12h-7z',
  edit: 'M4 16l-1 5 5-1 12-12-4-4zM13 7l4 4',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  plus: 'M4 12h16M12 4v16',
  arrow: 'M6 18 18 6M7 6h11v11',
  sound: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  trash: 'M4 6h16M9 3h6M6 6l1 15h10l1-15',
}
export const $ = (id) => document.getElementById(id)
export const icon = (n) =>
  '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[n] +
  '"/></svg>'
export const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export function math(target, s) {
  target.innerHTML = esc(s)
    .replace(/^==(.{1,120}?)==[ \t]*\n*/, '<small>$1</small>')
    .replace(/\[(\/?)(b|i|u|s|sup|sub|code)\]/gi, '<$1$2>')
  window.renderMathInElement(target, {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '$', right: '$', display: false },
      { left: '\\(', right: '\\)', display: false },
      { left: '\\[', right: '\\]', display: true },
    ],
    trust: false,
    throwOnError: false,
  })
}
export function download(deck) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(deck, null, 2)], { type: 'application/json' }))
  a.download = 'countdown.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
export function parse(text) {
  const data = JSON.parse(text)
  if (
    !Array.isArray(data) ||
    !data.length ||
    data.length > 300 ||
    JSON.stringify(data).length >= 300000 ||
    data.some(
      (q) =>
        typeof q?.statement !== 'string' ||
        !q.statement.trim() ||
        q.statement.length > 12000 ||
        !Number.isInteger(q.timeMS) ||
        q.timeMS < 0 ||
        q.timeMS > 3600000,
    )
  )
    throw Error('Use 1–300 nonempty slides with times from 0 to 3,600,000 ms.')
  return data
}
export async function copy(text, field) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    field.hidden = false
    field.value = text
    field.select()
    return false
  }
}
document.querySelectorAll('[data-icon]').forEach((e) => (e.innerHTML = icon(e.dataset.icon)))
