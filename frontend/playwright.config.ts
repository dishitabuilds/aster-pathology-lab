import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  use: {
    baseURL: process.env["E2E_BASE_URL"] || "http://127.0.0.1:4200",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  reporter: [["list"], ["html", { open: "never" }]],
  webServer: process.env["E2E_BASE_URL"]
    ? undefined
    : {
        command: "npm start -- --port 4200",
        url: "http://127.0.0.1:4200",
        reuseExistingServer: !process.env["CI"],
        timeout: 120_000,
      },
});
