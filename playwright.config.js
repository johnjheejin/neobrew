import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:8798";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.js",
  use: { baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  projects: ["chromium", "webkit"].map((browserName) => ({ name: browserName, use: { browserName } })),
  webServer: {
    command: "wrangler pages dev public --ip 127.0.0.1 --port 8798",
    url: baseURL,
    timeout: 30000,
    env: { WRANGLER_SEND_METRICS: "false" },
  },
});
