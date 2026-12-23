import "server-only";
import { desc, eq } from "drizzle-orm";
import type { Category, MapItem } from "@/lib/map";
import { getDb } from "./db";
import { dogs } from "./db/schema";
import { toProfile } from "./dogs";
import { getEstablishments } from "./establishments";

const categoryType = { vets: "vet", petshops: "petshop", adoption: "adoption" } as const;

export async function getMapItems(category: Category): Promise<MapItem[]> {
  if (category !== "strays") {
    const places = await getEstablishments(categoryType[category]);
    return places.map((place) => ({ kind: "establishment", ...place }));
  }
  // Adopted and deceased dogs keep their profile but leave the map.
  const rows = await getDb()
    .select()
    .from(dogs)
    .where(eq(dogs.status, "active"))
    .orderBy(desc(dogs.lastSeenAt));
  return rows.map((dog) => ({ kind: "dog", ...toProfile(dog) }));
}
