import { defineConfig } from "vite";

export default defineConfig({
  build: {
    ssr: true,
    target: "node24",
    outDir: "dist-server",
    rollupOptions: { input: { main: "server/main.ts", backup: "server/backup.ts" } },
  },
});
