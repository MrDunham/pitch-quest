import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";

// `npm run dev`      → plain http://localhost:5173 (getUserMedia works on localhost)
// `npm run dev:lan`  → https over LAN so an iPad can test against this machine
//                      (getUserMedia requires a secure context off-localhost)
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "lan" ? [basicSsl()] : [])],
  base: "./",
  server: {
    port: 5173,
    strictPort: true,
  },
}));
