/**
 * Highlighted words in captions: `Track **every** naira` draws "every" in the slide's
 * highlight colour. Only the colour changes, so wrapping and sizing use the plain text.
 * A `**` without a partner is kept as literal text.
 */

export interface MarkedText {
  /** The caption without the `**` markers. */
  text: string
  /** One flag per character of `text`: true when highlighted. */
  marks: boolean[]
}

export function parseMarks(source: string): MarkedText {
  let text = ''
  const marks: boolean[] = []
  const re = /\*\*([\s\S]+?)\*\*/g
  let last = 0
  for (let m = re.exec(source); m; m = re.exec(source)) {
    const before = source.slice(last, m.index)
    // One flag per UTF-16 unit, so flags line up with string indexing.
    text += before
    for (let i = 0; i < before.length; i++) marks.push(false)
    text += m[1]
    for (let i = 0; i < m[1].length; i++) marks.push(true)
    last = m.index + m[0].length
  }
  const rest = source.slice(last)
  text += rest
  for (let i = 0; i < rest.length; i++) marks.push(false)
  return { text, marks }
}

export const stripMarks = (source: string) => parseMarks(source).text
export const hasMarks = (source: string) => parseMarks(source).marks.some(Boolean)

export interface Run {
  text: string
  highlight: boolean
}

/**
 * Splits wrapped lines into same-colour runs. Wrapping only collapses whitespace, so the
 * non-space characters of `lines` appear in the same order as in `marked.text`; they are
 * matched one by one. Spaces take the colour of the character before them (they have no ink).
 */
export function lineRuns(lines: string[], marked: MarkedText): Run[][] {
  const flags: boolean[] = []
  for (let i = 0; i < marked.text.length; i++) if (!/\s/.test(marked.text[i])) flags.push(marked.marks[i])
  let k = 0
  return lines.map((line) => {
    const runs: Run[] = []
    let prev = false
    for (const ch of line.split('')) {
      const hl: boolean = /\s/.test(ch) ? prev : (flags[k++] ?? false)
      prev = hl
      const tail = runs[runs.length - 1]
      if (tail && tail.highlight === hl) tail.text += ch
      else runs.push({ text: ch, highlight: hl })
    }
    return runs
  })
}

/** Wraps the selection in `**`, or removes the markers if the selection is already wrapped. */
export function toggleMarks(value: string, start: number, end: number): { value: string; start: number; end: number } {
  const before = value.slice(0, start)
  const sel = value.slice(start, end)
  const after = value.slice(end)
  if (before.endsWith('**') && after.startsWith('**')) {
    return { value: before.slice(0, -2) + sel + after.slice(2), start: start - 2, end: end - 2 }
  }
  if (sel.startsWith('**') && sel.endsWith('**') && sel.length >= 4) {
    const inner = sel.slice(2, -2)
    return { value: before + inner + after, start, end: start + inner.length }
  }
  if (!sel) return { value, start, end }
  // Keep surrounding spaces outside the markers.
  const lead = sel.match(/^\s*/)![0]
  const trail = sel.match(/\s*$/)![0]
  const core = sel.slice(lead.length, sel.length - trail.length)
  if (!core) return { value, start, end }
  const next = `${before}${lead}**${core}**${trail}${after}`
  const s = start + lead.length + 2
  return { value: next, start: s, end: s + core.length }
}
