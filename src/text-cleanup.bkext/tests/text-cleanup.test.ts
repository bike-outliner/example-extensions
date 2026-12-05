import { Row } from 'bike/app'

describe('Text Cleanup', () => {
  const editor = bike.testEditor()
  const outline = editor.outline

  function insert(text: string): Row {
    let row: Row | undefined
    outline.transaction({ label: 'setup' }, () => {
      row = outline.insertRows([{ text }], outline.root)[0]
    })
    return row!
  }

  function run(command: string, text: string): string {
    const row = insert(text)
    editor.selectCaret(row, 0)
    bike.commands.performCommand(command, { editor })
    return row.text.string
  }

  it('normalizes only the selected text and keeps the selection', () => {
    const row = insert('\u{FB01}nd \u{FB02}ow')
    editor.selectText(row, 0, 3)
    bike.commands.performCommand('text:normalize-unicode', { editor })
    assert.equal(row.text.string, 'find \u{FB02}ow')
    const selection = editor.selection!
    assert.equal(selection.type, 'text')
    if (selection.type === 'text') {
      assert.equal(selection.detail.range[0], 0)
      assert.equal(selection.detail.range[1], 4)
    }
  })

  it('normalizes whole rows for a caret selection and keeps formatting', () => {
    const row = insert('o\u{FB04} x\u{00B2} \u{FF21}')
    outline.transaction({ label: 'setup' }, () => row.text.addAttribute('strong', '', [0, 2]))
    editor.selectCaret(row, 0)
    bike.commands.performCommand('text:normalize-unicode', { editor })
    assert.equal(row.text.string, 'offl x2 A')
    assert.equal(row.text.attributeAt('strong', 3), '')
    assert.equal(row.text.attributeAt('strong', 5), undefined)
  })

  it('removes invisible characters and keeps emoji joiners', () => {
    assert.equal(run('text:remove-invisible-characters', 'a­b​c d﻿'), 'abc d')
    const family = '\u{1F468}‍\u{1F469}‍\u{1F467}'
    assert.equal(run('text:remove-invisible-characters', family), family)
  })

  it('removes a formatted run that is entirely invisible', () => {
    const row = insert('ab​cd')
    outline.transaction({ label: 'setup' }, () => row.text.addAttribute('strong', '', [2, 3]))
    editor.selectCaret(row, 0)
    bike.commands.performCommand('text:remove-invisible-characters', { editor })
    assert.equal(row.text.string, 'abcd')
    assert.equal(row.text.attributeAt('strong', 2, 'downstream'), undefined)
  })

  it('straightens quotes', () => {
    assert.equal(run('text:straighten-quotes', '‘it’s’ “ok”'), '\'it\'s\' "ok"')
  })

  it('removes diacritics but keeps marks other scripts need', () => {
    assert.equal(run('text:remove-diacritics', 'Café naïve Ångström'), 'Cafe naive Angstrom')
    assert.equal(run('text:remove-diacritics', 'नमस्ते'), 'नमस्ते')
    assert.equal(run('text:remove-diacritics', 'が한'), 'が한')
  })
})
