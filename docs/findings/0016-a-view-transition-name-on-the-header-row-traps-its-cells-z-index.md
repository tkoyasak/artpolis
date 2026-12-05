# A `view-transition-name` on the header row traps its cells' `z-index`

Found 2026-12-06.

Below sm the panel's `th` cells were `position: sticky`, and the scroll-driven
row fade (`global.css`) animates each `tbody tr`'s opacity, which makes every
row a stacking context. Rows painted — and took taps — above the sticky header,
so a header tap after scrolling opened the row underneath instead of sorting.

Adding `z-index` to the `th` (1, then 100) changed nothing in Chromium:
`elementFromPoint` over a header button still returned a `td`. The header `tr`
carries a `view-transition-name`, which makes it a stacking context too; the
cells' `z-index` only orders them inside that `tr`, and the `tr` itself sits at
`z-index: auto`, painted in tree order before the later rows. Removing the row
animation, or moving `sticky` + `z-index` to the `thead` (outside the `tr`),
put the button back on top.

What it means: anything that must stack above the rows has to carry its
`z-index` on an ancestor of the named header `tr` — `TableView` makes the
`thead` the sticky, raised element.
