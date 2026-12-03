# Japanese font families lead the font stack

Decided 2026-12-04.

## Context

The site set no font and inherited Tailwind's default `--font-sans`, which names
no Japanese family. Nearly all content (entry names, `use`, visit records) is
Japanese, so every text run went through the browser's font fallback search,
which dominated layout — a sort click cost ~7× the layout of a named-font page
on macOS (docs/findings/0012). The priority for this site is speed.

Alternatives considered:

- Keep Tailwind's default — the measured cost stays.
- Append Japanese families after `ui-sans-serif, system-ui` — Latin text keeps
  the system UI font, but layout stayed about twice the Japanese-first stack's.
- Self-host a web font — a download on the critical path and a FOUT/FOIT trade
  for a site that only needs system fonts.

## Decision

`--font-sans` in `global.css` leads with Japanese system families —
`"Hiragino Sans", "Hiragino Kaku Gothic ProN"` (Apple), `"Noto Sans JP",
"Noto Sans CJK JP"` (Android/Linux), `"Yu Gothic UI", Meiryo` (Windows) — then
`sans-serif` and Tailwind's emoji families. `tests/css-contract.test.ts` pins
that a Japanese family comes first.

## Consequences

- Sorting, loading, and returning to the home page lay out much faster on macOS
  (docs/findings/0012). Other platforms were not measured.
- Latin text (numbers, years, dates) renders in the Japanese family's Latin
  glyphs instead of the system UI font — a visible change, accepted for speed.
- Reordering the stack to put a Latin family first gives back half the gain;
  re-measure before doing so.
