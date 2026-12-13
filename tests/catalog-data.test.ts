import { readdirSync, readFileSync } from "node:fs";

import { expect, test } from "vite-plus/test";

import { parseEntryFile } from "../src/lib/entry-file.ts";

// Astro's glob loader isn't available in plain Vitest, so these whole-catalog
// invariants read the entry files directly instead of getCollection.

const COLLECTIONS = ["projects", "kap92"] as const;

const dir = (d: string) => new URL(`../src/content/${d}/`, import.meta.url);
const mdNames = (d: string) => readdirSync(dir(d)).filter((name) => name.endsWith(".md"));

const excludedNumberOf = (file: string): number => {
  const text = readFileSync(new URL(file, dir("projects/_excluded")), "utf8");
  const match = text.match(/^number: *(\d+)/m);
  if (!match) throw new Error(`no number in projects/_excluded/${file}`);
  return Number(match[1]);
};

test("every entry file is named <four-digit number>.<id>.md", () => {
  for (const d of COLLECTIONS) {
    for (const file of mdNames(d)) {
      expect(() => parseEntryFile(file), `${d}/${file}`).not.toThrow();
    }
  }
});

test("no two files in a collection share an id, so two entries never claim one URL", () => {
  for (const d of COLLECTIONS) {
    const ids = mdNames(d).map((file) => parseEntryFile(file).id);
    expect(
      ids.filter((id, i) => ids.indexOf(id) !== i),
      d,
    ).toEqual([]);
  }
});

test("no official number is both catalogued and excluded — the excluded rows exist to account for the numbers the entries don't", () => {
  const catalogued = new Set(mdNames("projects").map((file) => parseEntryFile(file).number));
  for (const file of mdNames("projects/_excluded")) {
    const number = excludedNumberOf(file);
    expect(catalogued.has(number), `#${number} ${file}`).toBe(false);
  }
});
