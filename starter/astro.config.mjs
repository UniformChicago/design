import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig({
  site: "https://example.com",
  output: "static",
  build: { inlineStylesheets: "never" },
  vite: {
    server: {
      strictPort: true,
      proxy: { "/api": "http://127.0.0.1:4320", "/_uniform": "http://127.0.0.1:4320" },
    },
  },
});
