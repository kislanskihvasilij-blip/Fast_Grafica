import express from "express"
import app from "./app.ts"
const dev = process.argv.includes("--dev")
if (dev) {
  const { createServer } = await import("vite")
  app.use((await createServer({ server: { middlewareMode: true }, appType: "spa" })).middlewares)
} else app.use(express.static("dist"))
const port = Number(process.env.PORT || 4173)
app.listen(port, process.env.HOST || "127.0.0.1", () => console.log("Fast Grafica http://127.0.0.1:" + port))
