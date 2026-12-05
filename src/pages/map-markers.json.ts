import type { APIRoute } from "astro";

import { getMapMarkers } from "../data/map-markers.ts";

export const GET: APIRoute = async () => new Response(JSON.stringify(await getMapMarkers()));
