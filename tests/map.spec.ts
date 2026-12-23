import { expect, test } from "./fixtures";

test("each category shows only its own markers", async ({ page }) => {
  await page.goto("/en/map");
  const pins = page.locator("[data-category]");
  await expect(pins).toHaveCount(1); // adopted and deceased dogs are not shown
  await expect(pins).toHaveAttribute("aria-label", "TESTACTIVE");

  await page.getByRole("button", { name: "Veterinary Clinics" }).click();
  await expect(pins).toHaveCount(1);
  await expect(pins).toHaveAttribute("aria-label", "TEST vet");

  await page.getByRole("button", { name: "Pet Shops" }).click();
  await expect(pins).toHaveAttribute("aria-label", "TEST shop");

  await page.getByRole("button", { name: "Adoption Centres" }).click();
  await expect(pins).toHaveCount(0);
  await expect(page.getByText("No adoption centres have been added yet.")).toBeVisible();
});

test("a marker opens a preview by mouse and keyboard", async ({ page }) => {
  await page.goto("/en/map");
  const card = page.getByRole("region", { name: "Selected marker" });
  const pin = page.getByRole("button", { name: "TESTACTIVE" });
  await pin.click();
  await expect(card).toContainText("TESTACTIVE");
  await expect(card).toContainText("TEST breed");
  await expect(card).toContainText("Dec 1, 2026");
  await page.screenshot({ path: "test-results/shots/map-preview.png" });
  await card.getByRole("button", { name: "Close preview" }).click();
  await expect(card).toBeHidden();
  await pin.focus();
  await page.keyboard.press("Enter");
  await expect(card).toBeVisible();
  await page.getByRole("button", { name: "Pet Shops" }).click();
  await expect(card).toBeHidden();
});

test("zooming and dragging move the map", async ({ page }) => {
  await page.goto("/en/map");
  const pin = page.getByRole("button", { name: "TESTACTIVE" });
  await expect(pin).toBeVisible();
  const start = await pin.boundingBox();
  const map = (await page.getByRole("region", { name: "Map of Georgia" }).boundingBox())!;
  await page.mouse.move(map.x + 200, map.y + 250);
  await page.mouse.down();
  await page.mouse.move(map.x + 120, map.y + 250, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await pin.boundingBox())!.x).toBeLessThan(start!.x - 40);
  const beforeZoom = await pin.boundingBox();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(async () => (await pin.boundingBox())!.x).not.toBe(beforeZoom!.x);
});

test("place search moves the map, saves results and handles no matches", async ({ page, request }) => {
  await page.goto("/en/map");
  const pin = page.getByRole("button", { name: "TESTACTIVE" });
  await expect(pin).toBeVisible();
  const input = page.getByRole("searchbox", { name: "Search for a place in Georgia" });

  await input.fill("m");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("Type at least 2 characters.")).toBeVisible();

  await input.fill("Mestia");
  await input.press("Enter");
  await page.getByRole("button", { name: "TEST Mestia" }).click();
  await expect(pin).toBeHidden(); // pins far outside the view are taken off the map
  await expect(page.locator(".leaflet-overlay-pane path")).toBeInViewport();

  const stats = async () => (await request.get("http://localhost:3102/stats")).json();
  const first = await stats();
  expect(first.lastUserAgent).toContain("BnBForStrays");
  await input.press("Enter");
  await expect(page.getByRole("button", { name: "TEST Mestia" })).toBeVisible();
  expect((await stats()).requests).toBe(first.requests);

  await input.fill("nowhere");
  await input.press("Enter");
  await expect(page.getByText("No places found in Georgia.")).toBeVisible();
});

test("different searches are spaced at least a second apart", async ({ request }) => {
  await request.get("/api/places?locale=en&q=spacing-one");
  const start = Date.now();
  const response = await request.get("/api/places?locale=en&q=spacing-two");
  expect(response.ok()).toBe(true);
  expect(Date.now() - start).toBeGreaterThan(900);
});

test("invalid requests are refused", async ({ request }) => {
  expect((await request.get("/api/map?category=cats")).status()).toBe(400);
  expect((await request.get("/api/places?locale=en&q=a")).status()).toBe(400);
});

test("a failed load offers a retry", async ({ page }) => {
  await page.route("**/api/map?*", (route) => route.fulfill({ status: 500 }));
  await page.goto("/en/map");
  await expect(page.getByText("The markers couldn't be loaded.")).toBeVisible();
  await page.unroute("**/api/map?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "TESTACTIVE" })).toBeVisible();
});
