# Content model

## The catalog

- **`src/content/projects/`** — Artpolis commissioned new builds. Its
  `_excluded/` subdirectory holds the `excluded` collection: official-list rows
  with no visitable building, which the projects `*.md` pattern doesn't reach, so
  they never become entries. An excluded file is `number`, `name`, `reason`.
- **`src/content/kap92/`** — KAP'92 selected existing buildings.
- **`src/content.config.ts`** holds `catalogSchema`, which both catalog
  collections use to validate frontmatter at build.

An entry's body is Markdown, rendered on the detail page through `<Content />`.

- **`architects`** — one element per credited person or office. A joint
  venture or design consortium named as one body stays one element.
- **`sources`** — the prefecture's links: `page` (required), and `pdfJa` /
  `pdfEn` as non-empty lists. The detail page renders them; the Markdown body
  is free for notes.
- **`municipality`** — derived from `location` (`src/lib/address.ts`), not
  stored. A ward-less 熊本市 address fails the build.

## Visit records

`src/content/status/` is Markdown, one file per visit (`<date>-<HHMM>.md`); the
body holds the notes and photos. The frontmatter names one entry in a single
`entry` field, a collection-qualified reference that `getEntry` takes as is:

```yaml
entry:
  collection: kap92
  id: kumamoto-castle
```

## Identity and visit dates

Each catalog collection's glob loader takes the id from the filename through
`parseEntryFile` (`src/lib/entry-file.ts`), and the data layer reads the number
from the same name (see the glossary's **Id** and **Number**).
`tests/catalog-data.test.ts` pins the filename shape, that ids are unique per
collection, and that no number is both catalogued and excluded.

`getVisitsByEntry()` (`src/data/status.ts`) derives visit dates for both
collections, keyed by entry href (`/projects/<id>`, `/kap92/<id>`) so ids can't
collide across collections.

## Photos

External URLs in visit-record Markdown bodies — currently placeholders
(`media.example.com`); an R2 bucket is planned.
