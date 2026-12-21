export function convert(text) {
  const questions = text
    .replace(/\\end\{(?:enumerate|itemize)\}/g, '')
    .split(/\\item\b/)
    .slice(1)
  if (!questions.length) throw Error('Start each question with \\item or paste a JSON deck.')
  return questions.flatMap((row, i) => {
    const sep = row.search(/(?<!\\)%/)
    const statement = row.slice(0, sep).trim()
    const ans = row.slice(sep + 1).trim()
    if (sep < 0 || !statement || !ans)
      throw Error('Check the question and answer on item ' + (i + 1) + '. Separate them with %.')
    const math = ans.startsWith('$') ? ans : '$' + ans + '$'
    return [
      { statement, timeMS: 45000 },
      { statement: 'Answer: ' + math, timeMS: 0 },
    ]
  })
}
