import { defineConfig } from "@playwright/test";

const port = 3101;

// Uses the Microsoft Edge already installed on Windows, so no browser download is needed.
// Run `npm run build` first; the tests check the production build with a separate test database.
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  workers: 1,
  use: {
    baseURL: `http://localhost:${port}`,
    channel: "msedge",
    locale: "en-US",
  },
  webServer: [
    { command: "node tests/fake-place-service.mjs", url: "http://localhost:3102/stats" },
    {
      command: `npx tsx tests/prepare.ts && npx tsx scripts/ensure-admin.ts && npm run start -- -p ${port}`,
      url: `http://localhost:${port}/en`,
      env: {
        TURSO_DATABASE_URL: "file:data/test.db",
        TURSO_AUTH_TOKEN: "",
        BLOB_READ_WRITE_TOKEN: "",
        ADMIN_EMAIL: "admin@example.com",
        ADMIN_PASSWORD: "test-only-password",
        UPLOAD_DIR: "data/test-uploads",
        NOMINATIM_URL: "http://localhost:3102",
      },
    },
  ],
});
