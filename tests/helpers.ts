import { solveChallenge } from "altcha-lib/v1";
import type { APIRequestContext, Page } from "@playwright/test";
import sharp from "sharp";
import { expect } from "./fixtures";

export type Fields = Record<string, string>;

export const makePhoto = (color: string) =>
  sharp({ create: { width: 2400, height: 1600, channels: 3, background: color } })
    .withExif({ IFD0: { Copyright: "hidden-data" } })
    .jpeg()
    .toBuffer();

export async function solve(request: APIRequestContext) {
  const c = await (await request.get("/api/challenge")).json();
  const solution = await solveChallenge(c.challenge, c.salt, c.algorithm, c.maxnumber).promise;
  return Buffer.from(
    JSON.stringify({ algorithm: c.algorithm, challenge: c.challenge, number: solution!.number, salt: c.salt, signature: c.signature }),
  ).toString("base64");
}

let visitor = 0;
/** Sends a form like a new visitor each time, unless an address is given. */
export async function sendTo(url: string, request: APIRequestContext, fields: Fields, photo?: Buffer | null, address?: string) {
  const response = await request.post(url, {
    headers: { "x-real-ip": address ?? `10.${url.length}.0.${++visitor}` },
    multipart: {
      altcha: await solve(request),
      ...fields,
      ...(photo && { photo: { name: "dog.jpg", mimeType: "image/jpeg", buffer: photo } }),
    },
  });
  return { status: response.status(), body: await response.json() };
}

export async function dropPin(page: Page) {
  const map = page.getByRole("region", { name: "Choose a location" });
  await map.scrollIntoViewIfNeeded();
  await expect(map.locator(".leaflet-tile").first()).toBeAttached();
  const box = (await map.boundingBox())!;
  await map.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(page.getByText("Location chosen.")).toBeVisible();
}
