import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import tailwindcss from "@tailwindcss/vite";

import { aladinProxyPlugin } from "../../aladin-proxy.mjs";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), aladinProxyPlugin()],
  server: {
    port: 5174,
    proxy: {
      "/api": {
        target: "https://leda.kraysent.dev",
        changeOrigin: true,
      },
      "/admin": {
        target:
          loadEnv(mode, ".", "LEDA_ADMIN_API_TARGET").LEDA_ADMIN_API_TARGET ||
          "https://leda.kraysent.dev",
        changeOrigin: true,
      },
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    passWithNoTests: true,
  },
}));
