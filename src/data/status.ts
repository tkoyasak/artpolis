import { type CollectionEntry, getCollection, getEntry } from "astro:content";

import { type Category, categoryOf, entryHref, statusDate, statusHref } from "../lib/routes.ts";
import type { CatalogEntry } from "./entries.ts";

// Astro's `reference()` only shapes an id into a lookup; it never checks that
// the entry exists.
export async function getVisitedEntry(visit: CollectionEntry<"status">): Promise<CatalogEntry> {
  const ref = visit.data.entry;
  const entry = await getEntry(ref);
  if (!entry)
    throw new Error(`status ${visit.id}: references missing entry ${ref.collection}/${ref.id}`);
  return entry;
}

// Visit ids per entry, newest first, keyed by entry href. Entries
// with no visits are absent.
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

// Row for the visit timeline (StatusListTable); `id` keys both the /status/<id>
// link and the View Transition morph.
export type StatusRow = {
  id: string;
  date: string;
  href: string;
  name: string;
  category: Category;
  // The visited entry's href — the map marker key, so hovering a timeline row
  // can highlight that entry's marker.
  entryHref: string;
};

// Takes the bare id (not the status record) so callers holding only visit ids
// — the entry detail pages — can build rows too.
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

// Unordered: display order is owned by the table island (SortableTable's
// `sortingStore`), which sorts the same way on the server render.
export async function getStatusRows(): Promise<StatusRow[]> {
  const status = await getCollection("status");
  return Promise.all(
    status.map(async (visit) => toStatusRow(visit.id, await getVisitedEntry(visit))),
  );
}
