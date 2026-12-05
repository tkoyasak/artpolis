import type { APIRoute } from "astro";

import { getMapEntries } from "../data/map-entries.ts";

// Prerendered to /map-markers.json: one shared, cacheable asset for the
// persisted map island, instead of inline JSON duplicated into every page.
export const GET: APIRoute = async () => new Response(JSON.stringify(await getMapEntries()));
