// Builds the self-contained bundle the browser contracts load. Apps compile the source themselves.
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  define: { "import.meta.dev": "false" },
  plugins: [vue()],
  build: {
    outDir: ".contract-build",
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: { menu: "menu.js" },
      preserveEntrySignatures: "strict",
      output: { entryFileNames: "[name].js", inlineDynamicImports: true },
    },
  },
});
