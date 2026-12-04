import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// MOCK=1 swaps the real backend for an in-memory one (UI testing only).
const mockApi = {
  name: "mock-api",
  enforce: "pre",
  resolveId(source, importer) {
    if (process.env.MOCK === "1" && /\/lib\/api\.js$/.test(source) && importer && !importer.includes("/test/")) {
      return path.resolve(__dirname, "test/mockApi.js");
    }
  },
};

// base "./" so the same build works on the web AND inside the Android app.
export default defineConfig({
  base: "./",
  plugins: [mockApi, react()],
  build: {
    outDir: process.env.MOCK === "1" ? "dist-mock" : "dist",
    chunkSizeWarningLimit: 1500,
    // privacy.html + delete-account.html are the public pages Google Play asks for.
    rollupOptions: { input: { main: "index.html", privacy: "privacy.html", deleteAccount: "delete-account.html" } },
  },
});
