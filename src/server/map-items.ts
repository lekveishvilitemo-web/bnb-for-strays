import "server-only";
import { desc, eq } from "drizzle-orm";
import type { Category, MapItem } from "@/lib/map";
import { getDb } from "./db";
import { dogs, establishments } from "./db/schema";
import { toProfile } from "./dogs";

const establishmentTypes = { vets: "vet", petshops: "petshop", adoption: "adoption" } as const;

export async function getMapItems(category: Category): Promise<MapItem[]> {
  const db = getDb();

  if (category === "strays") {
    // Adopted and deceased dogs keep their profile but leave the map.
    const rows = await db
      .select()
      .from(dogs)
      .where(eq(dogs.status, "active"))
      .orderBy(desc(dogs.lastSeenAt));
    return rows.map((dog) => ({ kind: "dog", ...toProfile(dog) }));
  }

  const rows = await db
    .select()
    .from(establishments)
    .where(eq(establishments.type, establishmentTypes[category]));
  return rows.map((place) => ({
    kind: "establishment",
    id: place.id,
    lat: place.lat,
    lng: place.lng,
    photoUrl: place.photoUrl,
    name: place.name,
    address: place.address,
    phone: place.phone,
  }));
}
