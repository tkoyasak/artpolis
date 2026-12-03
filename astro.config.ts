import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// https://astro.build/config
// Static output (SSG): every page is prerendered at build time.
// Preact powers interactive islands.
export default defineConfig({
  integrations: [preact()],
  vite: {
    plugins: [tailwindcss()],
    // Strip the in-source vitest blocks from production bundles.
    define: { "import.meta.vitest": "undefined" },
    build: {
      rolldownOptions: {
        output: {
          // Split maplibre (~1 MB) into its own cacheable chunk (deliberately not
          // head-preloaded), dynamically imported by the map island only when the
          // map first shows. See docs/adr/0004.
          manualChunks(id: string) {
            return id.includes("maplibre-gl") ? "maplibre-gl" : undefined;
          },
        },
      },
    },
  },
});
