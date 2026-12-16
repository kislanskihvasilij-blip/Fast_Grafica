import { defineConfig } from "@playwright/test"
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5287",
    channel: process.env.BROWSER_CHANNEL || "chrome",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node server/index.ts",
    url: "http://127.0.0.1:5287",
    env: {
      PORT: "5287",
      HOST: "127.0.0.1",
      DATA_DIR: "test-results/db",
      PAYMENT_MODE: "demo",
      RATES_FILE: "",
    },
    reuseExistingServer: false,
  },
})
