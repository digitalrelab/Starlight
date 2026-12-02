import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";

const ui = createRequire(fileURLToPath(import.meta.resolve("@starlight/ui")));

export default defineConfig({
  site: "https://starlight.starchive.dev",
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
  fonts: [
    {
      provider: fontProviders.local(),
      name: "Geist",
      cssVariable: "--font-geist",
      display: "optional",
      fallbacks: ["system-ui", "sans-serif"],
      options: {
        variants: [
          {
            weight: "100 900",
            style: "normal",
            src: [ui.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")],
          },
        ],
      },
    },
  ],
});
