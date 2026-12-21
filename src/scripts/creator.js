import { $, copy, download, math, parse, icon } from './ui.js'
import { convert } from './convert.mjs'
const list = $('builder')
const cards = () => Array.from(list.children)
const msg = (text) => ($('feedback').textContent = text)
let dirty = false
function update() {
  cards().forEach((c, i) => {
    c.querySelector('h2').textContent = 'Slide ' + (i + 1)
    c.querySelector('[data-action=up]').disabled = i === 0
    c.querySelector('[data-action=down]').disabled = c === list.lastElementChild
  })
}
function append(q = { statement: '', timeMS: 45000 }) {
  const section = $('slideForm').content.firstElementChild.cloneNode(true)
  section.querySelectorAll('[data-icon]').forEach((e) => (e.innerHTML = icon(e.dataset.icon)))
  const text = section.querySelector('textarea')
  text.value = q.statement
  section.querySelector('input').value = q.timeMS / 1000
  function render() {
    math(section.querySelector('.math'), text.value)
  }
  text.oninput = render
  render()
  list.append(section)
  return text
}
list.oninput = () => {
  dirty = true
  msg('')
}
list.onclick = (e) => {
  const button = e.target.closest('button')
  if (!button) return
  const row = button.closest('section')
  switch (button.dataset.action) {
    case 'up':
      list.insertBefore(row, row.previousElementSibling)
      break
    case 'down':
      list.insertBefore(row.nextElementSibling, row)
      break
    case 'delete': {
      const next = row.nextElementSibling
      row.remove()
      msg('Slide removed. ')
      const undo = document.createElement('button')
      undo.textContent = 'Undo'
      undo.onclick = () => {
        list.insertBefore(row, next?.parentNode === list ? next : null)
        dirty = true
        update()
        msg('')
      }
      $('feedback').append(undo)
      break
    }
  }
  dirty = true
  update()
  button.focus()
}
function add() {
  const t = append()
  update()
  t.focus()
}
$('new').onclick = add
$('import').onclick = () => {
  $('tools').hidden = false
  $('source').focus()
}
$('dismiss').onclick = () => ($('tools').hidden = true)
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  if (file.size > 1500000) return msg('Choose a smaller deck.')
  $('source').value = await file.text()
  e.target.value = ''
}
$('append').onclick = () => {
  try {
    const raw = $('source').value.trim()
    const rows = parse(raw.startsWith('[') ? raw : JSON.stringify(convert(raw)))
    const blank = list.childElementCount === 1 && !list.querySelector('textarea').value.trim()
    if (rows.length + (blank ? 0 : list.childElementCount) > 300)
      return msg('A deck can hold up to 300 slides.')
    if (blank) list.replaceChildren()
    rows.forEach(append)
    update()
    dirty = true
    $('tools').hidden = true
    $('source').value = ''
    msg('Added ' + rows.length + ' slides.')
  } catch (e) {
    msg(e instanceof SyntaxError ? 'Check the JSON and try again.' : e.message)
  }
}
async function save(clipboard) {
  try {
    const deck = parse(
      JSON.stringify(
        cards().map((c) => ({
          statement: c.querySelector('textarea').value,
          timeMS: Math.round(c.querySelector('input').valueAsNumber * 1000),
        })),
      ),
    )
    if (clipboard) {
      if (!(await copy(JSON.stringify(deck), $('copyText')))) return msg('Select the JSON and copy it.')
    } else download(deck)
    dirty = false
    msg(
      clipboard
        ? 'Deck copied. Paste it into Load slides in your room.'
        : 'Download started. Choose Load slides in your room to open the file.',
    )
  } catch (e) {
    msg(e.message)
  }
}
$('copy').onclick = () => save(true)
$('download').onclick = () => save(false)
const data = new URLSearchParams(location.search).get('data')
try {
  if (data) {
    parse(data).forEach(append)
    update()
  } else add()
} catch {
  add()
  msg('This deck could not be opened. Import a valid JSON deck.')
}
if (location.pathname === '/converter') $('import').click()
window.addEventListener('beforeunload', (e) => {
  if (dirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
