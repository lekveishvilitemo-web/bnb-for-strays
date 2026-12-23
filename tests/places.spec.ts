import type { APIRequestContext } from "@playwright/test";
import { expect, test } from "./fixtures";
import { dropPin, makePhoto, sendTo, type Fields } from "./helpers";

const SPOT = { lat: "41.93123", lng: "43.51234" };
const addPlace = (request: APIRequestContext, fields: Fields, photo?: Buffer | null) =>
  sendTo("/api/establishments", request, fields, photo);
const addDog = (request: APIRequestContext, fields: Fields, photo?: Buffer | null) =>
  sendTo("/api/adoptable-dogs", request, fields, photo);
const listed = async (request: APIRequestContext, category: string) =>
  (await (await request.get(`/api/map?category=${category}`)).json()) as { id: number; name: string; dogs: { id: number }[] }[];

test("bad places are refused with a clear reason", async ({ request }) => {
  const good = { type: "vet", name: "TEST refused", address: "TEST street 1", ...SPOT };
  const cases: [Fields, string][] = [
    [{ ...good, name: "  " }, "nameRequired"],
    [{ ...good, address: "" }, "addressRequired"],
    [{ ...good, lat: "", lng: "" }, "locationRequired"],
    [{ ...good, lat: "48.85", lng: "2.35" }, "locationOutside"],
    [{ ...good, phone: "call me" }, "phoneInvalid"],
    [{ ...good, website: "javascript:alert(1)" }, "websiteInvalid"],
    [{ ...good, website: "not a site" }, "websiteInvalid"],
    [{ ...good, type: "casino" }, "invalid"],
    [{ ...good, description: "x".repeat(1501) }, "invalid"],
    [{ ...good, homepage: "http://spam" }, "spam"],
    [{ ...good, altcha: "fake" }, "spam"],
  ];
  for (const [fields, error] of cases) {
    expect((await addPlace(request, fields)).body, error).toEqual({ error });
  }
  expect((await addPlace(request, good, Buffer.from("not a photo"))).body).toEqual({ error: "photoInvalid" });
  expect((await listed(request, "vets")).some(({ name }) => name === "TEST refused")).toBe(false);
});

test("the same place is not listed twice, but another branch is allowed", async ({ request }) => {
  const place = { type: "petshop", name: "TEST Zoo-Shop", address: "TEST street 2", ...SPOT };
  const same = await Promise.all([1, 2, 3].map(() => addPlace(request, place)));
  expect(same.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
  expect((await addPlace(request, { ...place, name: "test zoo shop", lat: "41.932" })).body).toEqual({ error: "duplicate" });
  expect((await addPlace(request, { ...place, lat: "41.95" })).status).toBe(201);
  expect((await addPlace(request, { ...place, type: "vet" })).status).toBe(201);
});

test("dogs for adoption can only be added to an adoption centre", async ({ request }) => {
  const photo = await makePhoto("pink");
  const vet = (await listed(request, "vets"))[0];
  expect((await addDog(request, { establishmentId: String(vet.id), name: "TEST" }, photo)).body).toEqual({ error: "missing" });
  expect((await addDog(request, { establishmentId: "999999", name: "TEST" }, photo)).body).toEqual({ error: "missing" });

  const centre = await addPlace(request, { type: "adoption", name: "TEST small centre", address: "TEST", lat: "42.1", lng: "44.1" });
  const establishmentId = String(centre.body.id);
  expect((await addDog(request, { establishmentId, name: "TEST" })).body).toEqual({ error: "photoRequired" });
  expect((await addDog(request, { establishmentId, name: "" }, photo)).body).toEqual({ error: "nameRequired" });
  expect((await sendTo("/api/adoptable-dogs/999999/adopted", request, {})).status).toBe(404);
});

for (const [type, tab, button, category, nameLabel] of [
  ["vet", "Veterinary clinic", "Add this clinic", "Veterinary Clinics", "Clinic name"],
  ["petshop", "Pet shop", "Add this shop", "Pet Shops", "Shop name"],
]) {
  test(`a visitor can add a ${type} and open it from the map`, async ({ page }) => {
    await page.setExtraHTTPHeaders({ "x-real-ip": `10.50.1.${type.length}` });
    const name = `TEST new ${type}`;
    await page.goto("/en/contribute");
    await page.getByRole("navigation", { name: "What would you like to add?" }).getByRole("link", { name: tab }).click();
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Enter a name." })).toBeFocused();

    await page.getByLabel(nameLabel).fill(name);
    await dropPin(page);
    await page.getByLabel("Address", { exact: true }).fill("TEST street 5");
    await page.getByLabel("Phone number").fill("+995 (32) 200-00-00");
    await page.getByLabel("Website").fill("example.com/test");
    await page.screenshot({ path: `test-results/shots/place-form-${type}.png`, fullPage: true });
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("heading", { name: "Thank you. It's now on the map." })).toBeVisible();

    await page.goto("/en/map");
    await page.getByRole("button", { name: category }).click();
    await page.getByRole("button", { name, exact: true }).press("Enter");
    await page.getByRole("button", { name: "View full profile" }).click();
    const modal = page.getByRole("dialog", { name });
    await expect(modal).toContainText("TEST street 5");
    await expect(modal.getByRole("link", { name: "+995 (32) 200-00-00" })).toHaveAttribute("href", "tel:+995322000000");
    await expect(modal.getByRole("link", { name: "example.com/test" })).toHaveAttribute("href", "https://example.com/test");
    await page.screenshot({ path: `test-results/shots/place-modal-${type}.png` });
    await page.keyboard.press("Escape");
    await expect(modal).toBeHidden();
  });
}

test("a centre lists its dogs, and an adopted dog leaves the list for good", async ({ page, request }) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": "10.50.2.1" });
  await page.goto("/en/contribute?type=adoption");
  await page.getByLabel("Centre name").fill("TEST centre");
  await page.getByLabel("Photo or logo").setInputFiles({ name: "logo.jpg", mimeType: "image/jpeg", buffer: await makePhoto("teal") });
  await expect(page.getByAltText("Your chosen photo")).toBeVisible();
  await dropPin(page);
  await page.getByLabel("Address", { exact: true }).fill("TEST street 9");
  await page.getByRole("button", { name: "Add this centre" }).click();
  await page.getByRole("link", { name: "Add a dog for adoption" }).click();

  await expect(page.getByText("This dog will be listed at TEST centre.")).toBeVisible();
  await page.getByRole("button", { name: "Add this dog" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Enter a name." })).toBeFocused();
  await page.getByLabel("Dog's name").fill("TEST Bim");
  await page.getByLabel("Photo (required)").setInputFiles({ name: "dog.jpg", mimeType: "image/jpeg", buffer: await makePhoto("orange") });
  await expect(page.getByAltText("Your chosen photo")).toBeVisible();
  await page.getByLabel("Age", { exact: true }).fill("2 years");
  await page.getByRole("button", { name: "Add this dog" }).click();
  await expect(page.getByRole("heading", { name: "Thank you. The dog has been added." })).toBeVisible();

  const centre = (await listed(request, "adoption")).find(({ name }) => name === "TEST centre")!;
  await addDog(request, { establishmentId: String(centre.id), name: "TEST Luna", gender: "female" }, await makePhoto("gray"));

  await page.goto("/en/map");
  await page.getByRole("button", { name: "Adoption Centres" }).click();
  await page.getByRole("button", { name: "TEST centre", exact: true }).press("Enter");
  await page.getByRole("button", { name: "View full profile" }).click();
  const modal = page.getByRole("dialog", { name: "TEST centre" });
  await expect(modal.getByRole("heading", { name: "TEST Luna" })).toBeVisible();
  await page.screenshot({ path: "test-results/shots/place-modal-adoption.png" });

  await modal.getByRole("button", { name: "Mark TEST Bim as adopted" }).click();
  await modal.getByRole("button", { name: "Cancel" }).click();
  await modal.getByRole("button", { name: "Mark TEST Bim as adopted" }).click();
  await modal.getByRole("button", { name: "Yes, adopted" }).click();
  await expect(modal.getByText("TEST Bim has been marked as adopted.")).toBeVisible();
  await expect(modal.getByRole("heading", { name: "TEST Bim" })).toBeHidden();

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "View full profile" }).click();
  await expect(modal.getByRole("heading", { name: "TEST Luna" })).toBeVisible();
  await expect(modal.getByRole("heading", { name: "TEST Bim" })).toBeHidden();

  await page.goto(`/en/places/${centre.id}`);
  await expect(page.getByRole("heading", { name: "TEST Luna" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "TEST Bim" })).toBeHidden();
});

test("the Georgian place forms and profiles fit a phone", async ({ page, request }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  const centre = (await listed(request, "adoption")).find(({ name }) => name === "TEST centre")!;
  const paths = ["vet", "petshop", "adoption"].map((type) => `/ka/contribute?type=${type}`);
  for (const path of [...paths, `/ka/contribute?centre=${centre.id}`, `/ka/places/${centre.id}`, "/ka/places/999999"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    if (path.startsWith("/ka/places/") && !path.endsWith("999999")) {
      await page.screenshot({ path: "test-results/shots/place-phone-ka.png", fullPage: true });
    }
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ეს ადგილი ვერ მოიძებნა");
});
