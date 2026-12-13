import { type Category, categoryOf, entryHref } from "../lib/routes.ts";
import { getCatalogEntries } from "./entries.ts";
import { getVisitsByEntry } from "./visits.ts";

export type MapMarker = {
  href: string;
  name: string;
  category: Category;
  visited: boolean;
  lat: number;
  lng: number;
};

export async function getMapMarkers(): Promise<MapMarker[]> {
  const [entries, visits] = await Promise.all([getCatalogEntries(), getVisitsByEntry()]);
  return entries.flatMap((entry) => {
    if ("unbuilt" in entry.data) return [];
    const href = entryHref(entry);
    return [
      {
        href,
        name: entry.data.name,
        category: categoryOf(entry.collection),
        visited: visits.has(href),
        lat: entry.data.lat,
        lng: entry.data.lng,
      },
    ];
  });
}
