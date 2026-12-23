import type { APIRequestContext, Page, PlaywrightWorkerArgs } from "@playwright/test";
import { sendTo, type Fields } from "./helpers";

/** Set in playwright.config.ts. Exists only in the test database. */
export const ADMIN = { email: "admin@example.com", password: "test-only-password" };

/** Published example account numbers, not real accounts. */
export const IBAN = { first: "GE29NB0000000101904917", second: "DE89370400440532013000", third: "GB82WEST12345698765432" };

/** A separate visitor with its own login. */
export const signedIn = (playwright: PlaywrightWorkerArgs["playwright"], baseURL: string) =>
  playwright.request.newContext({ baseURL });

export const register = (visitor: APIRequestContext, name: string, email: string, extra: Fields = {}) =>
  sendTo("/api/account/register", visitor, { name, email, password: "long-enough-1", ...extra });

export async function logIn(page: Page, email: string, password: string) {
  await page.goto("/en/account/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"));
}

export const profile = (name: string, { iban, ...extra }: Fields = {}): Fields => ({
  name,
  shortDescription: "TEST summary",
  description: "TEST description",
  email: "public@example.com",
  ...(iban && { iban, bankName: "TEST Bank", accountHolder: "TEST holder" }),
  ...extra,
});
