import { solveChallenge } from "altcha-lib/v1";
import type { APIRequestContext, Page } from "@playwright/test";
import sharp from "sharp";
import { expect, test } from "./fixtures";

type Fields = Record<string, string>;
const VAKE = { lat: "41.71012", lng: "44.75049" };
const SABURTALO = { lat: "41.72831", lng: "44.71772" };

const makePhoto = (color: string) =>
  sharp({ create: { width: 2400, height: 1600, channels: 3, background: color } })
    .withExif({ IFD0: { Copyright: "hidden-data" } })
    .jpeg()
    .toBuffer();

async function solve(request: APIRequestContext) {
  const c = await (await request.get("/api/challenge")).json();
  const solution = await solveChallenge(c.challenge, c.salt, c.algorithm, c.maxnumber).promise;
  return Buffer.from(
    JSON.stringify({ algorithm: c.algorithm, challenge: c.challenge, number: solution!.number, salt: c.salt, signature: c.signature }),
  ).toString("base64");
}

let visitor = 0;
async function send(request: APIRequestContext, fields: Fields, photo?: Buffer | null, address?: string) {
  const response = await request.post("/api/dogs", {
    headers: { "x-real-ip": address ?? `10.0.0.${++visitor}` },
    multipart: {
      altcha: await solve(request),
      ...fields,
      ...(photo && { photo: { name: "dog.jpg", mimeType: "image/jpeg", buffer: photo } }),
    },
  });
  return { status: response.status(), body: await response.json() };
}

const mapDogs = async (request: APIRequestContext) =>
  (await (await request.get("/api/map?category=strays")).json()) as { id: number; tagNumber: string; internalId: string; lat: number }[];

async function dropPin(page: Page) {
  const map = page.getByRole("region", { name: "Choose a location" });
  await map.scrollIntoViewIfNeeded();
  await expect(map.locator(".leaflet-tile").first()).toBeAttached();
  const box = (await map.boundingBox())!;
  await map.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(page.getByText("Location chosen.")).toBeVisible();
}

test("an existing tag updates the dog and moves it, however the tag is typed", async ({ request }) => {
  const photo = await makePhoto("brown");
  const first = await send(request, { identifier: "ge-12345", breed: "Mixed", areaName: "Saburtalo", ...SABURTALO }, photo);
  expect(first.status).toBe(201);
  expect(first.body.dog).toMatchObject({ tagNumber: "GE12345", internalId: null, lat: 41.728, lng: 44.718 });

  const second = await send(request, { identifier: "GE 12345", health: "Limping", areaName: "Vake", ...VAKE });
  expect(second.status).toBe(200);
  expect(second.body).toMatchObject({
    outcome: "updated",
    dog: { id: first.body.dog.id, lat: 41.71, areaName: "Vake", breed: "Mixed", health: "Limping", photoUrl: first.body.dog.photoUrl },
  });
  expect(second.body.dog.lastSeenAt).toBeGreaterThan(first.body.dog.lastSeenAt);

  const third = await send(request, { identifier: "GE12345", ...VAKE }, await makePhoto("white"));
  expect(third.body.dog.photoUrl).not.toBe(first.body.dog.photoUrl);
  expect((await mapDogs(request)).filter((dog) => dog.tagNumber === "GE12345")).toHaveLength(1);
});

test("the same new tag sent at the same moment creates one dog", async ({ request }) => {
  const photo = await makePhoto("gray");
  const results = await Promise.all([1, 2, 3, 4].map(() => send(request, { identifier: "RACE77", ...VAKE }, photo)));
  expect(results.map((result) => result.status).sort()).toEqual([200, 200, 200, 201]);
  expect(new Set(results.map((result) => result.body.dog.id)).size).toBe(1);
});

test("untagged dogs always get their own ID and can be found and tagged later", async ({ request }) => {
  const photo = await makePhoto("black");
  const same = { description: "Black, medium size", ...VAKE };
  const dogs = await Promise.all([1, 2, 3].map(() => send(request, same, photo)));
  const ids = dogs.map((dog) => dog.body.dog.internalId as string);
  expect(new Set(ids).size).toBe(3);
  for (const id of ids) expect(id).toMatch(/^BNB-\d{6}$/);

  const updated = await send(request, { identifier: ids[0].toLowerCase(), addedTag: "NEW-55", ...SABURTALO });
  expect(updated.body).toMatchObject({ outcome: "updated", dog: { internalId: ids[0], tagNumber: "NEW55" } });
  expect((await (await request.get("/api/dogs/new55")).json()).id).toBe(updated.body.dog.id);

  const clash = await send(request, { identifier: ids[1], addedTag: "NEW55", ...VAKE });
  expect(clash).toMatchObject({ status: 409, body: { error: "tagTaken" } });
});

test("adopted and deceased dogs leave the map but keep their profile", async ({ page, request }) => {
  const photo = await makePhoto("tan");
  for (const [tag, status, label] of [["HOME1", "adopted", "Adopted"], ["REST1", "deceased", "Deceased"]]) {
    await send(request, { identifier: tag, ...VAKE }, photo);
    expect((await mapDogs(request)).some((dog) => dog.tagNumber === tag)).toBe(true);
    expect((await send(request, { identifier: tag, status })).status).toBe(200);
    expect((await mapDogs(request)).some((dog) => dog.tagNumber === tag)).toBe(false);
    await page.goto(`/en/dogs/${tag}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(tag);
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
});

test("photos are resized, converted and stripped of hidden data", async ({ request }) => {
  const original = await makePhoto("red");
  expect(original.includes("hidden-data")).toBe(true);
  const { body } = await send(request, { identifier: "PHOTO1", ...VAKE }, original);
  const stored = await (await request.get(body.dog.photoUrl)).body();
  const info = await sharp(stored).metadata();
  expect(info).toMatchObject({ format: "webp", width: 1280 });
  expect(info.exif).toBeUndefined();
});

test("bad reports are refused with a clear reason", async ({ request }) => {
  const photo = await makePhoto("blue");
  const cases: [Fields, Buffer | null, string][] = [
    [{ ...VAKE }, null, "photoRequired"],
    [{}, photo, "locationRequired"],
    [{ lat: "48.85", lng: "2.35" }, photo, "locationOutside"],
    [{ identifier: "<script>", ...VAKE }, photo, "invalidIdentifier"],
    [{ identifier: "BNB-000000", ...VAKE }, photo, "invalidIdentifier"],
    [{ identifier: "BNB-888888", ...VAKE }, photo, "unknownId"],
    [{ ...VAKE }, Buffer.from("<svg onload='alert(1)'/>"), "photoInvalid"],
    [{ ...VAKE }, Buffer.alloc(4.05 * 1024 * 1024), "photoTooLarge"],
    [{ description: "x".repeat(601), ...VAKE }, photo, "invalid"],
    [{ status: "lost", ...VAKE }, photo, "invalid"],
    [{ homepage: "http://spam", ...VAKE }, photo, "spam"],
    [{ altcha: "fake", ...VAKE }, photo, "spam"],
  ];
  const before = (await mapDogs(request)).length;
  for (const [fields, file, error] of cases) {
    expect((await send(request, fields, file)).body, JSON.stringify(fields).slice(0, 80)).toEqual({ error });
  }
  expect((await mapDogs(request)).length).toBe(before);
});

test("a spam check works once, and reports per visitor are limited", async ({ request }) => {
  const altcha = await solve(request);
  expect((await send(request, { altcha, identifier: "TESTACTIVE", ...VAKE })).status).toBe(200);
  expect((await send(request, { altcha, identifier: "TESTACTIVE", ...VAKE })).body.error).toBe("spam");

  for (let i = 0; i < 10; i++) {
    expect((await send(request, { identifier: "TESTACTIVE", ...VAKE }, null, "10.9.9.9")).status).toBe(200);
  }
  expect((await send(request, { identifier: "TESTACTIVE", ...VAKE }, null, "10.9.9.9")).status).toBe(429);
});

test("a visitor can add a dog, see it on the map, open it and update it", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": "10.1.1.1" });
  await page.goto("/en/contribute");
  await page.getByRole("button", { name: "Add this dog" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Add a photo" })).toBeFocused();

  await page.getByLabel("Ear tag number or BNB ID").fill("ui-001");
  await page.getByLabel("Photo (required)").setInputFiles({ name: "dog.jpg", mimeType: "image/jpeg", buffer: await makePhoto("orange") });
  await expect(page.getByAltText("Your chosen photo")).toBeVisible();
  await dropPin(page);
  await page.getByLabel("Breed, if you know it").fill("TEST visitor breed");
  await page.screenshot({ path: "test-results/shots/report-form.png", fullPage: true });
  await page.getByRole("button", { name: "Add this dog" }).click();
  await expect(page.getByRole("heading", { name: "Thank you. The dog has been added." })).toBeVisible();

  await page.goto("/en/map");
  await page.getByRole("button", { name: "UI001" }).press("Enter");
  await page.getByRole("button", { name: "View full profile" }).click();
  const modal = page.getByRole("dialog", { name: "UI001" });
  await expect(modal).toContainText("TEST visitor breed");
  await page.screenshot({ path: "test-results/shots/dog-modal.png" });
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();

  await page.getByRole("button", { name: "View full profile" }).click();
  await modal.getByRole("link", { name: "Report an update" }).click();
  await expect(page.getByText("UI001 is already listed")).toBeVisible();
  await page.getByLabel("What is the dog's situation now?").selectOption("adopted");
  await page.getByRole("button", { name: "Send update" }).click();
  await expect(page.getByRole("heading", { name: "Thank you. The profile has been updated." })).toBeVisible();
  await page.getByRole("link", { name: "View profile" }).click();
  await expect(page.getByText("Adopted", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Adopted", { exact: true })).toBeVisible();
});

test("dogs reported at the same spot can each be opened", async ({ page, request }) => {
  const photo = await makePhoto("green");
  const spot = { lat: "42.5", lng: "41.9" };
  for (const identifier of ["SPOT1", "SPOT2"]) await send(request, { identifier, ...spot }, photo);
  await page.goto("/en/map");
  const group = page.getByRole("button", { name: "2 markers close together" });
  await expect(group).toBeVisible();
  await page.screenshot({ path: "test-results/shots/map-group.png" });
  for (const id of ["SPOT1", "SPOT2"]) {
    const pin = page.getByRole("button", { name: id, exact: true });
    await expect(async () => {
      if (!(await pin.isVisible())) await group.click({ timeout: 1000 });
      await expect(pin).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15000 });
    await pin.click();
    await expect(page.getByRole("region", { name: "Selected marker" })).toContainText(id);
    await page.getByRole("button", { name: "Close preview" }).click();
  }
});

test("the Georgian form and profile fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/ka/map");
  await page.getByLabel("ძაღლის პოვნა ნომრით").fill("bnb 900001");
  await page.getByRole("button", { name: "პოვნა" }).click();
  await expect(page).toHaveURL("/ka/dogs/BNB-900001");
  await expect(page.getByText("გაშვილებულია")).toBeVisible();
  for (const path of ["/ka/dogs/BNB-900001", "/ka/contribute", "/ka/dogs/NOPE99"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ამ ნომრით ძაღლი ვერ მოიძებნა");
});
