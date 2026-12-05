import { type CollectionEntry, getCollection, getEntry } from "astro:content";

import { type Category, categoryOf, entryHref, statusDate, statusHref } from "../lib/routes.ts";
import type { CatalogEntry } from "./entries.ts";

// `reference()` never checks that the entry exists.
export async function getVisitedEntry(visit: CollectionEntry<"status">): Promise<CatalogEntry> {
  const ref = visit.data.entry;
  const entry = await getEntry(ref);
  if (!entry)
    throw new Error(`status ${visit.id}: references missing entry ${ref.collection}/${ref.id}`);
  return entry;
}

export async function getVisitsByEntry(): Promise<Map<string, string[]>> {
  const status = await getCollection("status");
  const byEntry = new Map<string, string[]>();

  for (const visit of status) {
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

export type StatusRow = {
  id: string;
  date: string;
  href: string;
  name: string;
  category: Category;
  entryHref: string;
};

export function toStatusRow(id: string, entry: CatalogEntry): StatusRow {
  return {
    id,
    date: statusDate(id),
    href: statusHref(id),
    name: entry.data.name,
    category: categoryOf(entry.collection),
    entryHref: entryHref(entry),
  };
}

export async function getStatusRows(): Promise<StatusRow[]> {
  const status = await getCollection("status");
  return Promise.all(
    status.map(async (visit) => toStatusRow(visit.id, await getVisitedEntry(visit))),
  );
}
