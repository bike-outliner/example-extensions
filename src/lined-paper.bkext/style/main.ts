import {
  Color,
  Font,
  Image,
  Insets,
  Path,
  Rect,
  Shape,
  StyleContext,
  ViewportStyle,
  defineEditorStyleModifier,
} from 'bike/style'

const modifier = defineEditorStyleModifier('lined-paper', 'Lined Paper')

/** Tile width; the rule spans the tile edge to edge, so it reads as continuous at any width. */
const TILE_WIDTH = 512

/** Where each rule crosses its line box, 0 (top) to 1 (bottom, where the text sits). */
const RULE_POSITION = 1

/** How far the margin rule sits left of the text column, in points at the default text size. */
const MARGIN_RULE_INSET = 10

/** How far ruling continues past the last row, in viewport heights. */
const OVERSCAN = 1

interface Paper {
  /** Height of one line box, and so the pitch of the rule grid. */
  pitch: number
  hairline: number
  /** Point size every row and run is pinned to, so every line box is `pitch`. */
  pointSize: number
  /** Multiple that turns a font's natural height into exactly `pitch`. */
  lineHeightMultiple: number
  rule: Color
  margin: Color
  marginInset: number
  /** Viewport side padding, so the ruling can widen from the text column to the sheet. */
  padLeft: number
  padRight: number
}

/**
 * Paper metrics, cached per editor state from the base font. Seeded by the
 * viewport rule (which runs before row rules), so a heading can't derive a different grid.
 */
function paper(context: StyleContext, baseFont: Font, padding?: Insets): Paper {
  const cached = context.userCache.get('linedPaper') as Paper | undefined
  if (cached) {
    return cached
  }

  const fa = baseFont.resolve(context)
  const naturalHeight = fa.ascender - fa.descender

  // Round the pitch to a whole point. A fractional pitch accumulates rounding
  // error down the page and the text drifts off the rules.
  const pitch = Math.max(2, Math.round(naturalHeight * context.settings.lineHeightMultiple))

  const result: Paper = {
    pitch,
    // Whole points: shape images round to them, and a rounded hairline would make the
    // tile a fraction off `pitch`, walking the rules away from the text down the page.
    hairline: Math.max(1, Math.round(fa.uiScale)),
    pointSize: fa.pointSize,
    lineHeightMultiple: naturalHeight > 0 ? pitch / naturalHeight : 1,
    // Notebook blue and red; system colors adapt to light and dark.
    rule: Color.systemBlue().desaturated(2).alphaSet(0.35),
    margin: Color.systemRed().alphaSet(0.5),
    marginInset: Math.round(MARGIN_RULE_INSET * fa.uiScale),
    padLeft: padding?.left ?? 0,
    padRight: padding?.right ?? 0,
  }

  context.userCache.set('linedPaper', result)
  return result
}

/** One cell of the ruling: transparent, `pitch` tall, a hairline across its top. */
function ruleTile(p: Paper): Image {
  const shape = new Shape(Path.rect(new Rect(0, 0, TILE_WIDTH, p.hairline)))
  shape.fill.color = p.rule
  shape.line.width = 0
  // Image.fromShape sizes to the path's bounds, so padding supplies the tile's full height.
  shape.padding = new Insets(0, 0, Math.max(0, p.pitch - p.hairline), 0)
  return Image.fromShape(shape)
}

/**
 * Paints the ruling and margin rule on the page, under the rows. One pattern
 * spans the outline, so rows stay on it only while every line box is `pitch` tall.
 */
function rulePage(viewport: ViewportStyle, p: Paper, viewportHeight: number) {
  const tile = ruleTile(p)
  // Whole pitches, so the phase is the same whichever edge the pattern tiles from.
  const tail = Math.ceil((viewportHeight * OVERSCAN) / p.pitch) * p.pitch

  viewport.decoration('paperRules', (rules, layout) => {
    rules.color = Color.pattern(tile)
    rules.zPosition = -100
    // Widen from the text column out to the sheet edges.
    rules.anchor.x = 0
    rules.anchor.y = 0
    rules.x = layout.leading.offset(-p.padLeft)
    // Centered on `RULE_POSITION` of each line box: at 1, straddling the boundary below it.
    rules.y = layout.top.offset(Math.round(RULE_POSITION * p.pitch) - p.hairline / 2)
    rules.width = layout.width.offset(p.padLeft + p.padRight)
    rules.height = layout.height.offset(tail)
  })

  // The margin rule runs the full sheet: up through the top padding to the viewport edge.
  const head = viewport.padding.top + tail

  viewport.decoration('paperMargin', (margin, layout) => {
    margin.color = p.margin
    margin.zPosition = -99
    margin.anchor.x = 0
    margin.anchor.y = 0
    margin.x = layout.leading.offset(-p.marginInset)
    margin.y = layout.top.offset(-head)
    margin.width = layout.fixed(p.hairline)
    margin.height = layout.height.offset(head + tail)
  })
}

modifier.layer('base', (row, run, caret, viewport) => {
  viewport((context, viewport) => {
    const p = paper(context, viewport.font, viewport.padding)
    // Start the text column on the grid, and reclaim most of the half-viewport
    // of blank page Bike leaves at the bottom.
    viewport.padding.top = Math.round(viewport.padding.top / p.pitch) * p.pitch
    viewport.padding.bottom = Math.max(p.pitch * 4, viewport.padding.bottom * 0.2)
    rulePage(viewport, p, context.viewportSize.height)
  })

  row(`.*`, (context, row) => {
    const p = paper(context, row.text.font)

    // Rows have to butt together or the text falls out of step with the grid.
    row.padding.top = 0
    row.padding.bottom = 0
    row.text.margin.top = 0
    row.text.margin.bottom = 0
    row.text.padding.top = 0
    row.text.padding.bottom = 0
    row.text.lineHeightMultiple = p.lineHeightMultiple
    // Lines that still come out taller (attachments) round up to whole rules.
    row.text.lineHeightStep = p.pitch
  })
})

// Pin rows to the base point size (after Bike's row formatting, so headings
// keep weight and notes italics); a taller line box would break the grid.
modifier.layer('row-formatting', (row) => {
  row(`.*`, (context, row) => {
    const p = paper(context, row.text.font)
    row.text.font = row.text.font.withPointSize(p.pointSize)
    row.text.lineHeightMultiple = p.lineHeightMultiple
  })
})

// Same for inline runs: code and sub/sup would otherwise change a line's
// metrics and lift that one line off the ruling.
modifier.layer('run-formatting', (row, run) => {
  run(`.*`, (context, text) => {
    const p = paper(context, text.font)
    text.font = text.font.withPointSize(p.pointSize)
  })
})
