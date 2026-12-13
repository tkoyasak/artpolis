import { type CollectionEntry, getCollection, getEntry } from "astro:content";

import { type Category, categoryOf, entryHref, visitDate, visitHref } from "../lib/routes.ts";
import type { CatalogEntry } from "./entries.ts";

// `reference()` never checks that the entry exists.
export async function getVisitedEntry(visit: CollectionEntry<"visits">): Promise<CatalogEntry> {
  const ref = visit.data.entry;
  const entry = await getEntry(ref);
  if (!entry)
    throw new Error(`visit ${visit.id}: references missing entry ${ref.collection}/${ref.id}`);
  return entry;
}

export async function getVisitsByEntry(): Promise<Map<string, string[]>> {
  const visits = await getCollection("visits");
  const byEntry = new Map<string, string[]>();

  for (const visit of visits) {
    const href = entryHref(visit.data.entry);
    const ids = byEntry.get(href) ?? [];
    ids.push(visit.id);
    byEntry.set(href, ids);
  }

  for (const ids of byEntry.values()) {
    ids.sort((a, b) => b.localeCompare(a));
  }
  return byEntry;
}

export type VisitRow = {
  id: string;
  date: string;
  href: string;
  name: string;
  category: Category;
  entryHref: string;
};

export function toVisitRow(id: string, entry: CatalogEntry): VisitRow {
  return {
    id,
    date: visitDate(id),
    href: visitHref(id),
    name: entry.data.name,
    category: categoryOf(entry.collection),
    entryHref: entryHref(entry),
  };
}

export async function getVisitRows(): Promise<VisitRow[]> {
  const visits = await getCollection("visits");
  return Promise.all(
    visits.map(async (visit) => toVisitRow(visit.id, await getVisitedEntry(visit))),
  );
}
