import { defineConfig } from "vite";

export default defineConfig({
  build: {
    ssr: true,
    target: "es2022",
    outDir: "dist-cloudflare-worker",
    rollupOptions: { input: "cloudflare/worker.ts", output: { entryFileNames: "worker.js" } },
  },
});
