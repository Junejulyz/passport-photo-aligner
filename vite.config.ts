import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// All processing is client-side. The MediaPipe WASM runtime and models are
// self-hosted in public/mediapipe — the app makes no external requests at all.
export default defineConfig({
  // Relative base so the built site works under any path, including a GitHub
  // Pages project subpath (https://<user>.github.io/<repo>/).
  base: "./",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
});
