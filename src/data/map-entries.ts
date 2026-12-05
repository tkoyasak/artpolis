import { type Category, categoryOf, entryHref } from "../lib/routes.ts";
import { getCatalogEntries } from "./entries.ts";
import { getVisitsByEntry } from "./status.ts";

// One marker per entry, served to the vanilla map island.
export type MapEntry = {
  href: string; // shared key with the table row
  name: string;
  category: Category;
  visited: boolean;
  lat: number;
  lng: number;
};

// In marker stacking order (getCatalogEntries): the map script registers
// markers in array order and later ones paint on top.
export async function getMapEntries(): Promise<MapEntry[]> {
  const [entries, visits] = await Promise.all([getCatalogEntries(), getVisitsByEntry()]);
  return entries.map((entry) => {
    const href = entryHref(entry);
    return {
      href,
      name: entry.data.name,
      category: categoryOf(entry.collection),
      visited: visits.has(href),
      lat: entry.data.lat,
      lng: entry.data.lng,
    };
  });
}
