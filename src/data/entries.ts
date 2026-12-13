import { type CollectionEntry, getCollection } from "astro:content";

import { parseEntryFile } from "../lib/entry-file.ts";
import { type CatalogCollection, type Category, categoryOf, entryHref } from "../lib/routes.ts";
import { getVisitsByEntry } from "./visits.ts";

export type CatalogEntry = CollectionEntry<"projects"> | CollectionEntry<"kap92">;

export async function getCatalogEntries(): Promise<CatalogEntry[]> {
  const [projects, kap92] = await Promise.all([getCollection("projects"), getCollection("kap92")]);
  return [...kap92, ...projects];
}

export type EntryRow = {
  href: string;
  category: Category;
  number: number;
  name: string;
  architects: string[];
  completedYear: number | null;
};

export async function getEntryRows(): Promise<EntryRow[]> {
  return (await getCatalogEntries()).map((entry) => toEntryRow(entry));
}

export async function entryStaticPaths(collection: CatalogCollection) {
  const entries = await getCollection(collection);
  const visits = await getVisitsByEntry();
  return entries.map((entry) => ({
    params: { id: entry.id },
    props: { entry, visitIds: visits.get(entryHref(entry)) ?? [] },
  }));
}

export function entryNumber(entry: CatalogEntry): number {
  if (!entry.filePath) throw new Error(`${entry.collection}/${entry.id}: no file path`);
  return parseEntryFile(entry.filePath).number;
}

export function entryMapFocus(entry: CatalogEntry) {
  if ("unbuilt" in entry.data) return undefined;
  return { lat: entry.data.lat, lng: entry.data.lng, href: entryHref(entry) };
}

export function toEntryRow(entry: CatalogEntry): EntryRow {
  return {
    href: entryHref(entry),
    category: categoryOf(entry.collection),
    number: entryNumber(entry),
    name: entry.data.name,
    ...("unbuilt" in entry.data
      ? { architects: [], completedYear: null }
      : { architects: entry.data.architects, completedYear: entry.data.completedYear ?? null }),
  };
}
