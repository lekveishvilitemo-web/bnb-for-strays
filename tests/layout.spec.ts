import { expect, test, type Page } from "./fixtures";

const sizes = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 820, height: 1180 },
  phone: { width: 375, height: 740 },
};
const paths = ["", "/map", "/organizations", "/contribute", "/about", "/account/login", "/account/register"];

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

for (const [name, viewport] of Object.entries(sizes)) {
  for (const locale of ["ka", "en"]) {
    test(`${locale} pages fit a ${name} screen without errors`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(viewport);
      for (const path of paths) {
        await page.goto(`/${locale}${path}`);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `sideways scrolling on ${path || "/"}`).toBeLessThanOrEqual(0);
      }
      await page.goto(`/${locale}`);
      for (const image of await page.locator("main img").all()) {
        await image.scrollIntoViewIfNeeded();
        await expect
          .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
          .toBeGreaterThan(0);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `test-results/shots/${name}-${locale}.png`, fullPage: true });
      expect(errors).toEqual([]);
    });
  }
}

test("sidebar links open each page", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  for (const [label, path] of [
    ["Map", "/en/map"],
    ["Organizations & Charities", "/en/organizations"],
    ["Add Information", "/en/contribute"],
    ["About", "/en/about"],
    ["Home", "/en"],
  ]) {
    await nav.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(path);
    await expect(nav.getByRole("link", { name: label, exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
});

test("language switch keeps the page and is remembered", async ({ page }) => {
  await page.setViewportSize(sizes.desktop);
  await page.goto("/en/about");
  await page.getByRole("link", { name: "ქართული" }).click();
  await expect(page).toHaveURL("/ka/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("პროექტის შესახებ");
  await expect(page.locator("html")).toHaveAttribute("lang", "ka");
  await page.goto("/");
  await expect(page).toHaveURL("/ka");
});

test("phone menu opens, closes with Escape, and closes after navigating", async ({ page }) => {
  await page.setViewportSize(sizes.phone);
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(nav).toBeVisible();
  await page.screenshot({ path: "test-results/shots/phone-menu.png" });
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Open menu" }).click();
  await nav.getByRole("link", { name: "Map" }).click();
  await expect(page).toHaveURL("/en/map");
  await expect(nav).toBeHidden();
});

test("unknown pages show a translated message", async ({ page }) => {
  const response = await page.goto("/ka/nope");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("გვერდი ვერ მოიძებნა");
});
