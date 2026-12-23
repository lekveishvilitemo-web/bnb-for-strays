import "server-only";
import { desc, eq } from "drizzle-orm";
import type { Category, MapItem } from "@/lib/map";
import { getDb } from "./db";
import { dogs, establishments } from "./db/schema";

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
    return rows.map((dog) => ({
      kind: "dog",
      id: dog.id,
      lat: dog.lat,
      lng: dog.lng,
      photoUrl: dog.photoUrl,
      identifier: dog.tagNumber ?? dog.internalId ?? "",
      breed: dog.breed,
      areaName: dog.areaName,
      lastSeenAt: dog.lastSeenAt.getTime(),
    }));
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
