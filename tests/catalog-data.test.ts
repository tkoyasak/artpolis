import { readdirSync, readFileSync } from "node:fs";

import { expect, test } from "vite-plus/test";

import { parseEntryFile } from "../src/lib/entry-file.ts";

// Astro's glob loader isn't available in plain Vitest, so these whole-catalog
// invariants read the entry files directly instead of getCollection.

const COLLECTIONS = ["projects", "kap92"] as const;

const dir = (d: string) => new URL(`../src/content/${d}/`, import.meta.url);
const mdNames = (d: string) => readdirSync(dir(d)).filter((name) => name.endsWith(".md"));
const isUnbuilt = (d: string, file: string) =>
  /^unbuilt:/m.test(readFileSync(new URL(file, dir(d)), "utf8"));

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

test("an unbuilt entry's number belongs to it alone: an official row is either unbuilt or has buildings, not both", () => {
  const files = mdNames("projects");
  const builtNumbers = new Set(
    files.filter((file) => !isUnbuilt("projects", file)).map((file) => parseEntryFile(file).number),
  );
  for (const file of files.filter((file) => isUnbuilt("projects", file))) {
    expect(builtNumbers.has(parseEntryFile(file).number), file).toBe(false);
  }
});
