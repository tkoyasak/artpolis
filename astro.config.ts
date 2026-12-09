import { satteri } from "@astrojs/markdown-satteri";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { defineHastPlugin } from "satteri";

const externalLinksInNewTab = defineHastPlugin({
  name: "external-links-in-new-tab",
  element: {
    filter: ["a"],
    visit(node, context) {
      if (!String(node.properties.href ?? "").startsWith("http")) return;
      context.setProperty(node, "target", "_blank");
      context.setProperty(node, "rel", ["noopener", "noreferrer"]);
    },
  },
});

// https://astro.build/config
// Static output (SSG): every page is prerendered at build time.
// Preact powers interactive islands.
export default defineConfig({
  integrations: [preact()],
  markdown: {
    processor: satteri({ hastPlugins: [externalLinksInNewTab] }),
  },
  vite: {
    plugins: [tailwindcss()],
    // Strip the in-source vitest blocks from production bundles.
    define: { "import.meta.vitest": "undefined" },
  },
});
