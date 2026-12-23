import "server-only";
import { eq, lt } from "drizzle-orm";
import { z } from "zod";
import type { Place } from "@/lib/map";
import { getDb } from "./db";
import { placeSearches } from "./db/schema";
import { allowRequest } from "./rate-limit";

// Usage rules: https://operations.osmfoundation.org/policies/nominatim/
// At most one request per second for the whole site, no search-as-you-type,
// saved results, and an address that can be changed without new code.
const SERVICE_URL = process.env.NOMINATIM_URL ?? "https://nominatim.openstreetmap.org";
const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";
const CACHE_MS = 30 * 24 * 60 * 60 * 1000;
const SPACING_MS = 1100;

const responseSchema = z.array(
  z.object({
    place_id: z.number(),
    display_name: z.string(),
    lat: z.coerce.number(),
    lon: z.coerce.number(),
  }),
);

export class PlaceSearchBusyError extends Error {}

export async function searchPlaces(query: string, locale: "ka" | "en"): Promise<Place[]> {
  const db = getDb();
  const key = `${locale}:${query.toLowerCase().replace(/\s+/g, " ")}`;

  const cached = await db.query.placeSearches.findFirst({ where: eq(placeSearches.key, key) });
  if (cached && cached.createdAt.getTime() > Date.now() - CACHE_MS) {
    return cached.results as Place[];
  }

  let allowed = false;
  for (let attempt = 0; attempt < 4 && !allowed; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, SPACING_MS));
    allowed = await allowRequest("place-search", 1, SPACING_MS);
  }
  if (!allowed) throw new PlaceSearchBusyError();

  const url = new URL("/search", SERVICE_URL);
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    countrycodes: "ge",
    limit: "5",
    "accept-language": locale,
  }).toString();
  const response = await fetch(url, {
    headers: { "User-Agent": `BnBForStrays/1.0 (+${SITE_URL})` },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Place search returned ${response.status}`);

  const results = responseSchema.parse(await response.json()).map((place) => ({
    id: place.place_id,
    name: place.display_name,
    lat: place.lat,
    lng: place.lon,
  }));

  const createdAt = new Date();
  await db
    .insert(placeSearches)
    .values({ key, results, createdAt })
    .onConflictDoUpdate({ target: placeSearches.key, set: { results, createdAt } });
  await db.delete(placeSearches).where(lt(placeSearches.createdAt, new Date(Date.now() - CACHE_MS)));
  return results;
}
