import { resolve } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    // Dos páginas: la landing 3D y la de tablas de lecturas (sin Three.js)
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        lecturas: resolve(import.meta.dirname, "lecturas/index.html"),
      },
    },
  },
  test: { environment: "node" },
} as any);
