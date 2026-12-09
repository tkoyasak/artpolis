import { unified } from "@astrojs/markdown-remark";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import rehypeExternalLinks from "rehype-external-links";

// https://astro.build/config
// Static output (SSG): every page is prerendered at build time.
// Preact powers interactive islands.
export default defineConfig({
  integrations: [preact()],
  markdown: {
    processor: unified({
      rehypePlugins: [[rehypeExternalLinks, { target: "_blank", rel: ["noopener", "noreferrer"] }]],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
    // Strip the in-source vitest blocks from production bundles.
    define: { "import.meta.vitest": "undefined" },
  },
});
