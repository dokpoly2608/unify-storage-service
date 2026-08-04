import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Reads .env from the monorepo root so ports are shared with the backend.
const BACKEND_PORT = process.env.BACKEND_PORT ?? "3046";
const WEB_PORT = process.env.WEB_PORT ?? "5146";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(WEB_PORT),
    proxy: {
      "/api": `http://localhost:${BACKEND_PORT}`,
    },
  },
});
