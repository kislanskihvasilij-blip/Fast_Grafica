import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": import.meta.dirname } },
  server: {
    fs: { deny: ["**/.env*", "**/*.sqlite*", "**/data/**", "**/server/**", "**/.git/**", "**/*.{pem,crt}"] },
  },
})
