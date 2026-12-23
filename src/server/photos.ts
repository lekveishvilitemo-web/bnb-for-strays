import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, put } from "@vercel/blob";
import sharp from "sharp";
import { FormRejected } from "./form-rejected";

const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

const uploadDir = () =>
  path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.UPLOAD_DIR ?? "data/uploads");

/**
 * Re-creates the picture from its pixels. That proves it is a real image and
 * removes hidden data such as the GPS position a phone may add.
 */
async function cleanPhoto(file: File) {
  if (file.size > MAX_PHOTO_BYTES) throw new FormRejected("photoTooLarge");
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!format || !ALLOWED_FORMATS.has(format)) throw new Error(`Format ${format}`);
    return await image
      .rotate()
      .resize(1280, 1280, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new FormRejected("photoInvalid");
  }
}

export async function storePhoto(file: File) {
  const data = await cleanPhoto(file);
  const name = `${randomUUID()}.webp`;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`photos/${name}`, data, {
      access: "public",
      contentType: "image/webp",
      cacheControlMaxAge: 365 * 24 * 60 * 60,
    });
    return blob.url;
  }
  if (process.env.VERCEL) throw new Error("Vercel Blob is not connected to this project.");
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), data);
  return `/api/uploads/${name}`;
}

/** Used when a report fails after its photo was stored. */
export async function discardPhoto(url: string) {
  try {
    if (url.startsWith("/api/uploads/")) await rm(path.join(uploadDir(), path.basename(url)));
    else await del(url);
  } catch (error) {
    console.error("Could not remove an unused photo", error);
  }
}

/** Development only. The live site serves photos straight from Vercel Blob. */
export async function readLocalPhoto(name: string) {
  if (process.env.VERCEL || !/^[0-9a-f-]{36}\.webp$/.test(name)) return null;
  return readFile(path.join(uploadDir(), name)).catch(() => null);
}
