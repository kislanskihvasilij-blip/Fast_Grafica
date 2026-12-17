import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": import.meta.dirname } },
  build: {
    // Keep infrequently used Unicode ranges out of the render-blocking CSS.
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: "react", test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ }],
        },
      },
    },
  },
  server: {
    fs: { deny: ["**/.env*", "**/*.sqlite*", "**/data/**", "**/server/**", "**/.git/**", "**/*.{pem,crt}"] },
  },
})
