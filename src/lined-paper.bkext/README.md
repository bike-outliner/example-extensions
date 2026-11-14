# Lined Paper

Ruled notebook paper: a uniform grid of horizontal rules across the page, a red
margin rule down the left, and text sitting on the lines.

A theme can't draw rules (a `.bktheme` has no decorations or pattern fills), so
this is a style modifier, `style/main.ts`. It works with any theme: enable the
extension and every document is ruled. The rules are system blue and the margin
rule system red, like real notebook paper, both translucent and adapting to light
and dark.

## How the ruling is drawn

Two viewport decorations (`viewport.decoration`): the ruling, filled with a
tiling pattern color (`Color.pattern`) whose tile is one line-box tall with a
hairline across it, and the margin rule. Their layout is the visible outline
(the focused branch when focused), widened from the text column out to the
sheet edges and carried on `OVERSCAN` viewports into the blank page below.

Viewport decorations belong to the page, not to any row, so inserting, moving
or folding rows animates the text over ruling that stays put. Row decorations
can't do that: every row edit clips, fades or moves some row's decorations.

A decoration gets one layout, so it can't repeat per line, but it doesn't need
to because the pattern tiles. One pattern spans the page, so text stays on the
rules only while every line box is exactly one pitch tall.

## Keeping text on the lines

The grid is uniform by construction. Getting the *text* to sit on it is the
harder half, because Bike's line height is per line — `(ascent + descent) ×
lineHeightMultiple` — so anything that changes a line's font metrics changes its
height and walks the text off the ruling. The modifier locks the rhythm:

- every line box is pinned to exactly one `pitch`, via a computed
  `lineHeightMultiple`, and `row.text.lineHeightStep = pitch` keeps any taller line
  on the rules: text lines round up, and attachment pictures resize to whole rules;
- inter-row gaps are removed (`row.padding` top/bottom, text margin and padding),
  which overrides the Row Spacing setting;
- every row and run is pinned back to the base point size after Bike's own
  formatting has run, so headings keep their weight and notes their italics but
  nothing changes size.

## Knobs

All at the top of `style/main.ts`:

| Constant | What it does |
| --- | --- |
| `RULE_POSITION` | Where each rule crosses its line box, 0 (top) to 1 (bottom, where the text sits). **Turn this first** if text floats above or below the rules rather than sitting on them. |
| `MARGIN_RULE_INSET` | How far the red margin rule sits left of the text column, in points at the default text size. |
| `OVERSCAN` | How far ruling continues past the last row, in viewport heights. |
| `TILE_WIDTH` | Pattern tile width. Cosmetic; only affects how often the tile seam recurs. |

## Known limits

- **Attachment pictures** resize to their nearest whole number of rules, so
  Actual Size is only approximate on lined paper.
- **Ruling belongs to the document, not the window.** It stops `OVERSCAN`
  viewports past the last row. Truly page-infinite ruling would need a pattern
  or image `fill` in the theme's material grammar.
- **Text stays on the rules only through the rhythm lock.** `lineHeightStep` rounds
  line heights, but not row padding or text margins: anything that adds those
  moves every row after it off the rules.
- **Sub/superscript** keep their baseline offset but lose their size change,
  because a larger run would make its line taller.
