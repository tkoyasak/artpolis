import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// https://astro.build/config
// Static output (SSG): every page is prerendered at build time.
// Preact powers interactive islands.
export default defineConfig({
  integrations: [preact()],
  // src/lib/prefetch.ts replaces it (docs/adr/0029).
  prefetch: false,
  vite: {
    plugins: [tailwindcss()],
    // Strip the in-source vitest blocks from production bundles.
    define: { "import.meta.vitest": "undefined" },
  },
});
