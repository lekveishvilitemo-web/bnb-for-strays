import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { makePhoto, sendTo } from "./helpers";
import { ADMIN, IBAN, logIn, profile, register, signedIn } from "./members";

const card = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const review = (admin: APIRequestContext, id: number, decision: string, version: number, note = "") =>
  sendTo(`/api/admin/organizations/${id}/review`, admin, { decision, version: String(version), note });

test("an organization registers, is approved, and appears to visitors", async ({ page, browser }) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": "10.60.0.1" });
  await page.goto("/en/organizations");
  await expect(page.getByText("No organizations have been published yet.")).toBeVisible();
  await page.getByRole("link", { name: "Register your organization" }).click();
  await page.getByLabel("Organization name").fill("TEST Paws");
  await page.getByLabel("Email").fill("paws@example.com");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "at least 10 characters" })).toBeFocused();
  await page.getByLabel("Password").fill("long-enough-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Fill in your profile" })).toBeVisible();

  await expect(page.getByLabel("Organization name")).toHaveValue("TEST Paws");
  await page.getByLabel("Logo or main photo").setInputFiles({ name: "logo.jpg", mimeType: "image/jpeg", buffer: await makePhoto("purple") });
  await expect(page.getByAltText("Your chosen photo")).toBeVisible();
  await page.getByLabel("Short description").fill("TEST short text");
  await page.getByLabel("Full description").fill("TEST full text");
  await page.getByLabel("Email", { exact: true }).fill("public@example.com");
  await page.getByLabel("Facebook").fill("facebook.com/test");
  await page.getByLabel("How to volunteer").fill("TEST walk the dogs");
  await page.getByLabel("Bank name").fill("TEST Bank");
  await page.getByLabel("Account holder").fill("TEST Paws");
  await page.getByLabel("IBAN").fill("GE29 NB00 0000 0101 9049 18");
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Check the IBAN" })).toBeFocused();
  await page.getByLabel("IBAN").fill("GE29 NB00 0000 0101 9049 17");
  await page.getByRole("button", { name: "Send for approval" }).click();
  await expect(page.getByRole("heading", { name: "Waiting for approval" })).toBeVisible();

  await page.getByLabel("Add a photo").setInputFiles({ name: "a.jpg", mimeType: "image/jpeg", buffer: await makePhoto("navy") });
  await expect(page.getByAltText("Photo 1")).toBeVisible();
  await page.screenshot({ path: "test-results/shots/account.png", fullPage: true });
  await page.goto("/en/organizations");
  await expect(card(page, "TEST Paws")).toBeHidden();

  const admin = await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "10.60.0.2" } });
  const adminPage = await admin.newPage();
  await logIn(adminPage, ADMIN.email, ADMIN.password);
  await expect(adminPage.getByRole("heading", { name: "Latest submissions" })).toBeVisible();
  await adminPage.getByRole("link", { name: /Organizations.*1 waiting/ }).click();
  await adminPage.getByRole("link", { name: "TEST Paws" }).click();
  await expect(adminPage.getByText("Login email: paws@example.com")).toBeVisible();
  await adminPage.screenshot({ path: "test-results/shots/admin-organization.png", fullPage: true });
  await adminPage.getByRole("button", { name: "Approve and publish" }).click();
  await adminPage.getByRole("button", { name: "Confirm" }).click();
  await expect(adminPage.getByRole("button", { name: "Take off the site" })).toBeVisible();
  await admin.close();

  await page.reload();
  await card(page, "TEST Paws").click();
  const modal = page.getByRole("dialog", { name: "TEST Paws" });
  await expect(modal).toContainText("TEST full text");
  await expect(modal).toContainText("GE29 NB00 0000 0101 9049 17");
  await expect(modal).toContainText("TEST walk the dogs");
  await expect(modal.getByRole("link", { name: "facebook.com/test" })).toHaveAttribute("href", "https://facebook.com/test");
  await expect(modal).not.toContainText("paws@example.com");
  await page.screenshot({ path: "test-results/shots/organization-modal.png" });
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
  await page.screenshot({ path: "test-results/shots/organizations.png", fullPage: true });
});

test("new names and bank details stay hidden until an admin approves exactly those details", async ({ playwright, baseURL, request }) => {
  const owner = await signedIn(playwright, baseURL!);
  const admin = await signedIn(playwright, baseURL!);
  await register(owner, "TEST Shelter", "shelter@example.com");
  await sendTo("/api/account/login", admin, ADMIN);
  const created = (await sendTo("/api/organizations", owner, profile("TEST Shelter", { iban: IBAN.first }))).body;
  expect(created.status).toBe("pending");
  const url = `/api/organizations/${created.id}`;
  const visible = async () => (await request.get("/en/organizations")).text();

  expect((await review(admin, created.id, "approve", created.version)).status).toBe(200);
  expect(await visible()).toContain(IBAN.first);

  const changed = (await sendTo(url, owner, profile("TEST Renamed", { iban: IBAN.second, shortDescription: "TEST new summary" }))).body;
  expect(changed).toMatchObject({ status: "approved", name: "TEST Shelter", donation: { iban: IBAN.first }, pending: { name: "TEST Renamed" } });
  let html = await visible();
  expect(html).toContain("TEST new summary");
  for (const hidden of [IBAN.second, "TEST Renamed"]) expect(html).not.toContain(hidden);

  // The details change again after the admin opened the page: the old approval must not go through.
  const swapped = (await sendTo(url, owner, profile("TEST Renamed", { iban: IBAN.third }))).body;
  expect((await review(admin, created.id, "approveChanges", changed.version)).body).toEqual({ error: "changed" });
  expect(await visible()).not.toContain(IBAN.third);
  expect((await review(admin, created.id, "approveChanges", swapped.version)).status).toBe(200);
  html = await visible();
  expect(html).toContain(IBAN.third);
  expect(html).toContain("TEST Renamed");

  // Taking bank details down needs no approval.
  const removed = (await sendTo(url, owner, profile("TEST Renamed"))).body;
  expect(removed).toMatchObject({ donation: null, pending: null });
  expect(await visible()).not.toContain(IBAN.third);

  expect((await review(admin, created.id, "reject", removed.version, "TEST note")).status).toBe(200);
  expect(await visible()).not.toContain("TEST Renamed");
  const again = (await sendTo(url, owner, profile("TEST Renamed"))).body;
  expect(again).toMatchObject({ status: "pending", adminNote: null });
  expect(await visible()).not.toContain("TEST Renamed");
  await Promise.all([owner.dispose(), admin.dispose()]);
});

test("nobody can change another organization or use admin tools", async ({ playwright, baseURL, request }) => {
  const owner = await signedIn(playwright, baseURL!);
  const stranger = await signedIn(playwright, baseURL!);
  await register(owner, "TEST Mine", "mine@example.com");
  // Asking for the admin role while signing up must have no effect.
  await register(stranger, "TEST Stranger", "stranger@example.com", { role: "admin" });
  const { id, version } = (await sendTo("/api/organizations", owner, profile("TEST Mine"))).body;

  expect((await sendTo(`/api/organizations/${id}`, stranger, profile("TEST Hacked"))).body).toEqual({ error: "missing" });
  expect((await sendTo(`/api/organizations/${id}/photos`, stranger, {}, await makePhoto("red"))).body).toEqual({ error: "missing" });
  expect((await sendTo(`/api/organizations/${id}`, request, profile("TEST Hacked"))).body).toEqual({ error: "signedOut" });
  expect((await sendTo("/api/organizations", owner, profile("TEST Second"))).status).toBe(409);

  const map = await (await request.get("/api/map?category=strays")).json();
  const actions: [string, Record<string, string>][] = [
    [`organizations/${id}/review`, { decision: "approve", version: String(version) }],
    [`organizations/${id}/password`, {}],
    [`organizations/${id}/delete`, {}],
    [`dogs/${map[0].id}/edit`, { gender: "male", status: "deceased", lat: "41.7", lng: "44.8" }],
    [`dogs/${map[0].id}/delete`, {}],
    ["places/1/delete", {}],
    ["adoptable-dogs/1/delete", {}],
    ["submissions/1/undo", {}],
  ];
  for (const [path, fields] of actions) {
    expect((await sendTo(`/api/admin/${path}`, stranger, fields)).body, path).toEqual({ error: "forbidden" });
    expect((await sendTo(`/api/admin/${path}`, request, fields)).body, path).toEqual({ error: "signedOut" });
  }
  for (const path of ["", "/dogs", "/dogs/1", "/places", "/places/1", "/organizations", `/organizations/${id}`]) {
    const seen = await stranger.get(`/en/admin${path}`);
    const html = await seen.text();
    for (const secret of ["mine@example.com", "TEST Mine", "TESTACTIVE"]) expect(html, path).not.toContain(secret);
    expect(seen.status(), path).toBe(404);
    expect((await request.get(`/en/admin${path}`)).url(), path).toContain("/en/account/login");
  }
  await Promise.all([owner.dispose(), stranger.dispose()]);
});

test("bad profiles are refused with a clear reason", async ({ playwright, baseURL }) => {
  const owner = await signedIn(playwright, baseURL!);
  await register(owner, "TEST Checks", "checks@example.com");
  const cases: [Record<string, string>, string][] = [
    [{ name: "" }, "nameRequired"],
    [{ description: "" }, "descriptionRequired"],
    [{ email: "" }, "contactRequired"],
    [{ email: "nope" }, "emailInvalid"],
    [{ website: "javascript:alert(1)" }, "linkInvalid"],
    [{ facebook: "https://facebook.com.evil.example/x" }, "linkInvalid"],
    [{ bankName: "TEST Bank" }, "bankIncomplete"],
    [{ bankName: "TEST", accountHolder: "TEST", iban: "GE00NB0000000101904917" }, "ibanInvalid"],
  ];
  for (const [fields, error] of cases) {
    expect((await sendTo("/api/organizations", owner, { ...profile("TEST Checks"), ...fields })).body, error).toEqual({ error });
  }
  const { id } = (await sendTo("/api/organizations", owner, profile("TEST Checks"))).body;
  const photo = await makePhoto("olive");
  for (let i = 0; i < 6; i++) expect((await sendTo(`/api/organizations/${id}/photos`, owner, {}, photo)).status).toBe(200);
  expect((await sendTo(`/api/organizations/${id}/photos`, owner, {}, photo)).body).toEqual({ error: "photoLimit" });
  expect((await sendTo(`/api/organizations/${id}/photos`, owner, { remove: "/api/uploads/other.webp" })).body).toEqual({ error: "missing" });
  await owner.dispose();
});

test("logins are limited, passwords can be changed, and logging out ends the session", async ({ playwright, baseURL, page }) => {
  const owner = await signedIn(playwright, baseURL!);
  const email = "login@example.com";
  await register(owner, "TEST Login", email);
  expect((await register(owner, "TEST Login", email)).body).toEqual({ error: "emailTaken" });

  const other = await signedIn(playwright, baseURL!);
  await sendTo("/api/account/login", other, { email, password: "long-enough-1" });
  const change = (currentPassword: string) =>
    sendTo("/api/account/password", owner, { currentPassword, newPassword: "even-longer-2" });
  expect((await change("wrong-password")).body).toEqual({ error: "passwordWrong" });
  expect((await change("long-enough-1")).status).toBe(200);
  // Other devices are logged out when the password changes.
  expect((await other.get("/en/account")).url()).toContain("/login");
  expect((await owner.get("/en/account")).url()).not.toContain("/login");

  await page.setExtraHTTPHeaders({ "x-real-ip": "10.60.5.1" });
  await logIn(page, email, "even-longer-2");
  await expect(page.getByText(`Logged in as ${email}`)).toBeVisible();
  const cookie = (await page.context().cookies()).find(({ name }) => name.includes("session_token"))!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax" });
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/en/account/login");
  // A copied cookie must be useless after logging out.
  await page.context().addCookies([cookie]);
  await page.goto("/en/account");
  await expect(page).toHaveURL("/en/account/login");

  const crossSite = await playwright.request.newContext({ baseURL, extraHTTPHeaders: { origin: "https://evil.example" } });
  expect((await sendTo("/api/account/login", crossSite, { email, password: "even-longer-2" })).body).toEqual({ error: "forbidden" });

  for (let i = 0; i < 8; i++) {
    expect((await sendTo("/api/account/login", other, { email, password: "guess" })).body.error).toBe("loginFailed");
  }
  expect((await sendTo("/api/account/login", other, { email, password: "even-longer-2" })).body).toEqual({ error: "tooManyLogins" });
  await Promise.all([owner.dispose(), other.dispose(), crossSite.dispose()]);
});

test("Georgian account pages fit a phone", async ({ page }) => {
  await page.setExtraHTTPHeaders({ "x-real-ip": "10.60.6.1" });
  await page.setViewportSize({ width: 375, height: 740 });
  const fits = async (path: string) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  };
  for (const path of ["/ka/organizations", "/ka/account/login", "/ka/account/register"]) await fits(path);
  await page.getByLabel("ორგანიზაციის სახელი").fill("TEST ტელეფონი");
  await page.getByLabel("ელფოსტა").fill("phone@example.com");
  await page.getByLabel("პაროლი").fill("long-enough-1");
  await page.getByRole("button", { name: "ანგარიშის შექმნა" }).click();
  await expect(page.getByRole("heading", { name: "შეავსე პროფილი" })).toBeVisible();
  await fits("/ka/account");
  await page.screenshot({ path: "test-results/shots/account-phone-ka.png", fullPage: true });
});
