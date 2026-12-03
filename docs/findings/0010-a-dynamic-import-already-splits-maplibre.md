# A dynamic import alone splits maplibre into its own chunk

Found 2026-12-03.

The map island loads maplibre with `import("maplibre-gl")`. ADR 0004 and
docs/findings/0001 credited the separate maplibre chunk to a `manualChunks`
rule in `astro.config.ts`. Building with and without that rule (astro 7.4,
Vite on Rolldown) gives the same output shape:

|                      | with `manualChunks`                      | without                                  |
| -------------------- | ---------------------------------------- | ---------------------------------------- |
| maplibre chunk       | own `maplibre-gl.<hash>.js`, 1,102,210 B | own `maplibre-gl.<hash>.js`, 1,101,829 B |
| imported by          | the `EntriesMap` script only             | same                                     |
| preload links in `/` | none                                     | none                                     |

Every other chunk is byte-identical; the ~400 B gap is in the maplibre chunk
itself. Rolldown names the natural chunk after its module, so even the file
name is kept.

What it means: the dynamic import is what makes maplibre a separate,
non-preloaded chunk; the `manualChunks` rule was redundant. Bundling maplibre
back into the island's chunk would take a static import, not the removal of a
chunk rule.
