import { test as base } from "@playwright/test";

const tile = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==",
  "base64",
);

// Map images are replaced, because OpenStreetMap forbids automated browsing of its map.
export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.route("https://tile.openstreetmap.org/**", (route) =>
      route.fulfill({ contentType: "image/png", body: tile }),
    );
    await provide(page);
  },
});

export { expect, type Page } from "@playwright/test";
