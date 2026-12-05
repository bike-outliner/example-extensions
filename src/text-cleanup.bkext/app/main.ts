import { AppExtensionContext, AttributedString, CommandContext, Range } from 'bike/app'

// Soft hyphen, zero-width space, word joiner, byte order mark. ZWJ/ZWNJ stay: emoji and some scripts need them.
const INVISIBLE = /[­​⁠﻿]/g
// No-break, figure and narrow no-break spaces.
const NO_BREAK_SPACE = /[   ]/g
// Combining marks used as accents on Latin, Greek and Cyrillic. Marks other scripts need for letters stay.
const DIACRITIC = /[̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯]/g

export async function activate(context: AppExtensionContext) {
  bike.commands.addCommands({
    commands: {
      'text:normalize-unicode': (context) =>
        transformSelection(context, bike.localize('Normalize Unicode'), (s) => s.normalize('NFKC')),
      'text:remove-invisible-characters': (context) =>
        transformSelection(context, bike.localize('Remove Invisible Characters'), (s) =>
          s.replace(INVISIBLE, '').replace(NO_BREAK_SPACE, ' ')
        ),
      'text:straighten-quotes': (context) =>
        transformSelection(context, bike.localize('Straighten Quotes'), (s) =>
          s.replace(/[‘’‚‛]/g, "'").replace(/[“”„‟]/g, '"')
        ),
      'text:remove-diacritics': (context) =>
        transformSelection(context, bike.localize('Remove Diacritics'), (s) =>
          s.normalize('NFD').replace(DIACRITIC, '').normalize('NFC')
        ),
    },
  })
}

/** Applies `transform` to the selected text, or to the whole text of each selected row. */
function transformSelection(context: CommandContext, label: string, transform: (s: string) => string): boolean {
  const editor = context.editor
  const selection = context.selection ?? editor?.selection
  if (!editor || !selection) return false

  editor.transaction({ label }, () => {
    if (selection.type === 'text') {
      const row = selection.row
      const [start, end] = selection.detail.range
      const delta = transformText(row.text, [start, end], transform)
      editor.selectText(row, start, end + delta)
    } else {
      for (const row of selection.rows) {
        transformText(row.text, [0, row.text.count], transform)
      }
    }
  })
  return true
}

/** Transforms `range` of `text` in place, run by run so formatting is kept. Returns the change in length. */
function transformText(text: AttributedString, range: Range, transform: (s: string) => string): number {
  const runs: { range: Range; attributes: Record<string, string> }[] = []
  let index = range[0]
  while (index < range[1]) {
    const effective: Range = [0, 0]
    const attributes = text.attributesAt(index, 'downstream', effective)
    const end = Math.min(effective[1], range[1])
    runs.push({ range: [index, end], attributes })
    index = end
  }

  let delta = 0
  for (const run of runs.reverse()) {
    const original = text.substring(run.range).string
    const transformed = transform(original)
    if (transformed === original) continue

    const before = text.count
    text.replace(run.range, transformed)
    const runDelta = text.count - before
    delta += runDelta
    if (transformed.length === 0) continue

    const newRange: Range = [run.range[0], run.range[1] + runDelta]
    // Inserted text inherits neighboring attributes; restore the run's own.
    for (const name of Object.keys(text.attributesAt(newRange[0], 'downstream'))) {
      if (!(name in run.attributes)) text.removeAttribute(name, newRange)
    }
    text.addAttributes(run.attributes, newRange)
  }
  return delta
}
