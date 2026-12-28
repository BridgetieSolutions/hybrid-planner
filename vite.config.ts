import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// `--mode single` inlines everything so scripts/single-file.mjs can emit one HTML page.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), tailwind()],
  build:
    mode === "single"
      ? { outDir: "dist-single", assetsInlineLimit: 1e8, cssCodeSplit: false, copyPublicDir: false }
      : { outDir: "dist" },
}));
