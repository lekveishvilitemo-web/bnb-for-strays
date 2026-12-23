import { defineConfig } from "@playwright/test";

const port = 3100;

// Uses the Microsoft Edge already installed on Windows, so no browser download is needed.
// Run `npm run build` first; the tests check the production build.
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  use: {
    baseURL: `http://localhost:${port}`,
    channel: "msedge",
    locale: "en-US",
  },
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: `http://localhost:${port}/en`,
    reuseExistingServer: true,
  },
});
