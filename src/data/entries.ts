import { type CollectionEntry, getCollection } from "astro:content";

import { type CatalogCollection, type Category, categoryOf, entryHref } from "../lib/routes.ts";
import { getVisitsByEntry } from "./status.ts";

export type CatalogEntry = CollectionEntry<"projects"> | CollectionEntry<"kap92">;

// Both collections, KAP'92 buildings first: the map's marker stacking order
// (later markers paint on top). Every other caller is order-agnostic.
export async function getCatalogEntries(): Promise<CatalogEntry[]> {
  const [projects, kap92] = await Promise.all([getCollection("projects"), getCollection("kap92")]);
  return [...kap92, ...projects];
}

// One row per catalog entry; `href` links the table row to its map marker.
export type EntryRow = {
  href: string;
  category: Category;
  number: number;
  name: string;
  completedYear: number | null;
};

// Unordered: row order and grouping are owned by the table island
// (SortableTable's `sortingStore`/`groups`), which sorts the same on the server.
export async function getEntryRows(): Promise<EntryRow[]> {
  return (await getCatalogEntries()).map((entry) => toEntryRow(entry));
}

export async function entryStaticPaths(collection: CatalogCollection) {
  const entries = await getCollection(collection);
  const visits = await getVisitsByEntry();
  return entries.map((entry) => ({
    params: { id: entry.id },
    props: { entry, visits: visits.get(entryHref(entry)) ?? [] },
  }));
}

// Base's `mapFocus` prop: coordinates plus the marker key, which on
// /status/<id> differs from the page path.
export function entryMapFocus(entry: CatalogEntry) {
  return { lat: entry.data.lat, lng: entry.data.lng, href: entryHref(entry) };
}

export function toEntryRow(entry: CatalogEntry): EntryRow {
  return {
    href: entryHref(entry),
    category: categoryOf(entry.collection),
    number: entry.data.number,
    name: entry.data.name,
    completedYear: entry.data.completedYear ?? null,
  };
}
