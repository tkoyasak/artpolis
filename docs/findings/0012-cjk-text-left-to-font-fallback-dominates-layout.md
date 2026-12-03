# CJK text left to font fallback dominates layout

Found 2026-12-04.

With no `font-family` of its own, the site used Tailwind's default `--font-sans`
(`ui-sans-serif, system-ui, sans-serif, …emoji`), which names no Japanese
family. Every Japanese text run then goes through the browser's per-run font
fallback search during text shaping.

Measured on the production home page (128 rows), system Chrome on macOS,
1280×900, CPU throttled 4×, eight sort clicks, main-thread trace totals:

| `font-family`                                                 | Layout  | of which `InlineNode::ShapeTextIncludingFirstLine` |
| ------------------------------------------------------------- | ------- | -------------------------------------------------- |
| Tailwind default (no Japanese family)                         | ~1250ms | ~1000ms                                            |
| `ui-sans-serif, system-ui, "Hiragino Sans", …, sans-serif`    | ~280ms  | ~100ms                                             |
| `"Hiragino Sans", "Hiragino Kaku Gothic ProN", …, sans-serif` | ~140ms  | not in the top events                              |

Sorting moves every `<tr>`; re-attached rows are laid out and their text
re-shaped, so a sort paid the fallback search for every row. JS for the same
eight sorts (Preact + TanStack) was ~140ms — the font, not the framework, was
the cost. The same shaping cost shows up wherever the table is laid out: on
load and on a return navigation to the home page.

What it means: name a Japanese family explicitly, and put it first — leading
with a Latin system family still left about half the cost. The numbers are for
macOS's fonts; other platforms' fallback chains differ and were not measured.
