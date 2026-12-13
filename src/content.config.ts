import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection, reference } from "astro:content";

import { municipalityOf } from "./lib/address.ts";
import { parseEntryFile } from "./lib/entry-file.ts";

const KUMAMOTO_LAT = { min: 32.0, max: 33.3 };
const KUMAMOTO_LNG = { min: 129.9, max: 131.4 };

const sourcesSchema = z.strictObject({
  page: z.url(),
  pdfJa: z.array(z.url()).nonempty().optional(),
  pdfEn: z.array(z.url()).nonempty().optional(),
});

const builtSchema = z
  .strictObject({
    name: z.string().min(1),
    location: z.string().min(1),
    lat: z.number().min(KUMAMOTO_LAT.min).max(KUMAMOTO_LAT.max),
    lng: z.number().min(KUMAMOTO_LNG.min).max(KUMAMOTO_LNG.max),
    architects: z.array(z.string().min(1)).nonempty(),
    completedYear: z.number().int().positive().optional(),
    use: z.string().min(1),
    sources: sourcesSchema.optional(),
  })
  .transform((data, ctx) => {
    const municipality = municipalityOf(data.location);
    if (!municipality) {
      ctx.addIssue({
        code: "custom",
        path: ["location"],
        message: `no municipality in 「${data.location}」 (a 熊本市 address must name its ward)`,
      });
      return z.NEVER;
    }
    return { ...data, municipality };
  });

const unbuiltSchema = z.strictObject({
  name: z.string().min(1),
  unbuilt: z.string().min(1),
  sources: sourcesSchema.optional(),
});

const catalogSchema = z.union([unbuiltSchema, builtSchema]);

const catalogLoader = (base: string) =>
  glob({ pattern: "*.md", base, generateId: ({ entry }) => parseEntryFile(entry).id });

const projects = defineCollection({
  loader: catalogLoader("./src/content/projects"),
  schema: catalogSchema,
});

const kap92 = defineCollection({
  loader: catalogLoader("./src/content/kap92"),
  schema: catalogSchema,
});

// The glob loader slugifies filenames into ids.
const statusSchema = z.xor(
  [z.object({ entry: reference("projects") }), z.object({ entry: reference("kap92") })],
  "a status record's entry is one { collection, id } naming a projects or kap92 entry",
);

const status = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/status" }),
  schema: statusSchema,
});

export const collections = { projects, kap92, status };

if (import.meta.vitest) {
  const { expect, test } = import.meta.vitest;

  const entry = {
    name: "some hall",
    location: "熊本市中央区某町1-1",
    lat: 32.8,
    lng: 130.7,
    architects: ["someone"],
    use: "hall",
  };

  test("a status record names exactly one entry: the reference is one field, so two entries cannot be named at all", () => {
    expect(statusSchema.safeParse({ entry: { collection: "projects", id: "foo" } }).success).toBe(
      true,
    );
    expect(statusSchema.safeParse({ entry: { collection: "kap92", id: "foo" } }).success).toBe(
      true,
    );
    expect(statusSchema.safeParse({}).success).toBe(false);
  });

  test("an entry reference names its collection, so a bare id — which would belong to both collections — is rejected", () => {
    expect(statusSchema.safeParse({ entry: "foo" }).success).toBe(false);
    expect(statusSchema.safeParse({ entry: { collection: "kap-92", id: "foo" } }).success).toBe(
      false,
    );
  });

  test("completedYear is optional and only positive: kap92 buildings can be historical or lack a year entirely", () => {
    expect(catalogSchema.safeParse(entry).success).toBe(true);
    expect(catalogSchema.safeParse({ ...entry, completedYear: 1607 }).success).toBe(true);
    expect(catalogSchema.safeParse({ ...entry, completedYear: 0 }).success).toBe(false);
  });

  test("coordinates outside Kumamoto's bounding box fail the build, so a swapped pair or a mis-geocode can't slip onto the map", () => {
    expect(catalogSchema.safeParse({ ...entry, lat: 130.7, lng: 32.8 }).success).toBe(false);
    expect(catalogSchema.safeParse({ ...entry, lat: 35.68, lng: 139.77 }).success).toBe(false);
  });

  test("an unbuilt entry carries only its name and why it has no building, so it can't half-claim a place on the map", () => {
    expect(catalogSchema.safeParse({ name: "構想", unbuilt: "構想のみ" }).success).toBe(true);
    expect(catalogSchema.safeParse({ name: "構想", unbuilt: "構想のみ", lat: 32.8 }).success).toBe(
      false,
    );
  });

  test("an unknown field fails the build, so a leftover or misspelt key can't sit in the frontmatter unread", () => {
    expect(catalogSchema.safeParse({ ...entry, number: 1 }).success).toBe(false);
  });

  test("architects lists at least one name; an entry with nobody credited is the unbuilt shape, not an empty list", () => {
    expect(catalogSchema.safeParse({ ...entry, architects: [] }).success).toBe(false);
  });

  test("sources always have the prefecture's page, and a PDF list is either absent or non-empty", () => {
    const page = "https://www.pref.kumamoto.jp/soshiki/115/1.html";
    expect(catalogSchema.safeParse({ ...entry, sources: { page } }).success).toBe(true);
    expect(catalogSchema.safeParse({ ...entry, sources: { pdfJa: [page] } }).success).toBe(false);
    expect(catalogSchema.safeParse({ ...entry, sources: { page, pdfJa: [] } }).success).toBe(false);
  });

  test("municipality is derived from location, not stored — the address is the only place a place is written down", () => {
    expect(catalogSchema.parse(entry)).toMatchObject({ municipality: "熊本市中央区" });
  });

  test("an address the municipality can't be read out of fails the build instead of rendering a ward-less row", () => {
    expect(catalogSchema.safeParse({ ...entry, location: "熊本市某町1-1" }).success).toBe(false);
  });
}
