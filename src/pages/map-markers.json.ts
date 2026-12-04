import type { APIRoute } from "astro";

import { getCatalogEntries } from "../data/entries.ts";
import { categoryOf, entryHref } from "../data/routes.ts";
import { getVisitsByEntry } from "../data/visits.ts";
import type { MapEntry } from "../features/map/contract.ts";

// Prerendered to /map-markers.json: one shared, cacheable asset for the
// persisted map island, instead of inline JSON duplicated into every page.
// The array is in marker stacking order (getCatalogEntries): the map script
// registers markers in array order and later ones paint on top.
export const GET: APIRoute = async () => {
  const [entries, visits] = await Promise.all([getCatalogEntries(), getVisitsByEntry()]);

  const markers: MapEntry[] = entries.map((entry) => {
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
  return new Response(JSON.stringify(markers));
};
