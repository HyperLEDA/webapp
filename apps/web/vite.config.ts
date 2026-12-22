import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";

import { aladinProxyPlugin } from "../../aladin-proxy.mjs";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), aladinProxyPlugin()],
  server: {
    proxy: {
      "/api": {
        target: "https://leda.kraysent.dev",
        changeOrigin: true,
      },
      "/admin": {
        target: "https://leda.kraysent.dev",
        changeOrigin: true,
      },
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
