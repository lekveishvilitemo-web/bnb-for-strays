import { expect, test, type Page } from "./fixtures";
import { makePhoto, sendTo } from "./helpers";
import { ADMIN, logIn, profile, register, signedIn } from "./members";

// Admin tools. Runs last, because it changes and deletes test data.

const VAKE = { lat: "41.71012", lng: "44.75049" };

test.beforeEach(async ({ page }, info) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": `10.70.0.${info.title.length}` });
});

async function confirm(page: Page, button: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
}

test("an admin can undo a bad report, but only the newest one", async ({ page, request }) => {
  const photo = await makePhoto("brown");
  await sendTo("/api/dogs", request, { identifier: "UNDO1", breed: "TEST original", ...VAKE }, photo);
  await sendTo("/api/dogs", request, { identifier: "UNDO1", breed: "TEST vandal", lat: "42.5", lng: "42.5" }, await makePhoto("lime"));
  await sendTo("/api/dogs", request, { identifier: "UNDO1", status: "deceased" });
  const dog = async () => (await request.get("/api/dogs/UNDO1")).json();
  expect(await dog()).toMatchObject({ breed: "TEST vandal", status: "deceased" });

  await logIn(page, ADMIN.email, ADMIN.password);
  await page.screenshot({ path: "test-results/shots/admin-activity.png", fullPage: true });
  const updates = page.getByRole("listitem").filter({ hasText: "Dog updated: UNDO1" });
  await expect(updates).toHaveCount(2);
  await updates.nth(1).getByRole("button", { name: "Undo" }).click();
  await updates.nth(1).getByRole("button", { name: "Confirm" }).click();
  await expect(updates.nth(1).getByRole("alert")).toContainText("newer change");

  await updates.nth(0).getByRole("button", { name: "Undo" }).click();
  await updates.nth(0).getByRole("button", { name: "Confirm" }).click();
  await expect(updates.nth(0).getByText("Undone")).toBeVisible();
  expect(await dog()).toMatchObject({ breed: "TEST vandal", status: "active" });
  await updates.nth(1).getByRole("button", { name: "Confirm" }).click();
  await expect(updates.nth(1).getByText("Undone")).toBeVisible();
  expect(await dog()).toMatchObject({ breed: "TEST original", status: "active", lat: 41.71 });
});

test("an admin can correct and delete a dog, and its photos go too", async ({ page, request }) => {
  const first = await sendTo("/api/dogs", request, { identifier: "WRONG1", breed: "TEST", ...VAKE }, await makePhoto("coral"));
  const second = await sendTo("/api/dogs", request, { identifier: "WRONG1", ...VAKE }, await makePhoto("gold"));
  await logIn(page, ADMIN.email, ADMIN.password);
  await page.getByRole("link", { name: "Dogs", exact: true }).click();
  await page.getByRole("searchbox", { name: "Number, breed or area" }).fill("wrong-1");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("link", { name: "WRONG1" }).click();

  await page.getByLabel("Ear tag number").fill("TESTACTIVE");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "already in use" })).toBeVisible();
  // Removing a mistyped tag gives the dog a BNB ID instead.
  await page.getByLabel("Ear tag number").fill("");
  await page.getByLabel("Breed").fill("TEST corrected");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^BNB-\d{6}$/);
  await page.screenshot({ path: "test-results/shots/admin-dog.png", fullPage: true });
  const id = (await page.getByRole("heading", { level: 1 }).textContent())!;
  expect(await (await request.get(`/api/dogs/${id}`)).json()).toMatchObject({ breed: "TEST corrected", tagNumber: null });

  await confirm(page, "Delete this dog");
  await expect(page).toHaveURL("/en/admin/dogs");
  expect((await request.get(`/api/dogs/${id}`)).status()).toBe(404);
  for (const { body } of [first, second]) expect((await request.get(body.dog.photoUrl)).status()).toBe(404);
});

test("an admin can correct a place and delete a centre with its dogs", async ({ page, request }) => {
  const centre = await sendTo("/api/establishments", request, { type: "adoption", name: "TEST admin centre", address: "TEST", ...VAKE });
  const photo = await makePhoto("salmon");
  const dog = await sendTo("/api/adoptable-dogs", request, { establishmentId: String(centre.body.id), name: "TEST Rex" }, photo);
  await sendTo(`/api/adoptable-dogs/${dog.body.id}/adopted`, request, {});

  await logIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/en/admin/places/${centre.body.id}`);
  await page.getByLabel("Centre name").fill("TEST fixed centre");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("TEST fixed centre");

  await page.getByRole("link", { name: "TEST Rex" }).click();
  await page.getByLabel("Status").selectOption("available");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto(`/en/places/${centre.body.id}`);
  await expect(page.getByRole("heading", { name: "TEST Rex" })).toBeVisible();

  await page.goto(`/en/admin/places/${centre.body.id}`);
  await confirm(page, "Delete this place");
  await expect(page).toHaveURL("/en/admin/places");
  await page.goto(`/en/places/${centre.body.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We couldn't find this place");
  expect((await request.get(dog.body.photoUrl)).status()).toBe(404);
});

test("an admin can reset an organization's password and delete it", async ({ page, playwright, baseURL, request }) => {
  const owner = await signedIn(playwright, baseURL!);
  await register(owner, "TEST Forgetful", "forgetful@example.com");
  const { id } = (await sendTo("/api/organizations", owner, profile("TEST Forgetful"))).body;

  await logIn(page, ADMIN.email, ADMIN.password);
  await page.goto(`/en/admin/organizations/${id}`);
  await confirm(page, "Reset password");
  const password = (await page.getByRole("status").filter({ hasText: "Copy it now" }).locator("p").nth(1).textContent())!;
  expect((await owner.get("/en/account")).url()).toContain("/login");
  expect((await sendTo("/api/account/login", owner, { email: "forgetful@example.com", password: "long-enough-1" })).status).toBe(401);
  expect((await sendTo("/api/account/login", owner, { email: "forgetful@example.com", password })).status).toBe(200);

  await confirm(page, "Delete organization");
  await expect(page).toHaveURL("/en/admin/organizations");
  expect((await owner.get("/en/account")).url()).toContain("/login");
  expect((await sendTo("/api/account/login", request, { email: "forgetful@example.com", password })).status).toBe(401);
  await owner.dispose();
});

test("Georgian admin pages fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await logIn(page, ADMIN.email, ADMIN.password);
  for (const path of ["", "/dogs", "/dogs/1", "/places", "/places/1", "/organizations", "/organizations/1"]) {
    await page.goto(`/ka/admin${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
});
