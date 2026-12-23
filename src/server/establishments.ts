import "server-only";
import { and, asc, between, eq } from "drizzle-orm";
import {
  comparableName,
  type AdoptableDog,
  type EstablishmentProfile,
  type EstablishmentType,
} from "@/lib/establishments";
import type { Gender } from "@/lib/dogs";
import type { Coordinates } from "@/lib/map";
import { getDb } from "./db";
import { adoptableDogs, establishments, submissions } from "./db/schema";
import { FormRejected } from "./form-rejected";

const toDog = (row: typeof adoptableDogs.$inferSelect): AdoptableDog => ({
  id: row.id,
  name: row.name,
  photoUrl: row.photoUrl,
  breed: row.breed,
  gender: row.gender,
  age: row.age,
  description: row.description,
});

const toProfile = (row: typeof establishments.$inferSelect, dogs: AdoptableDog[]): EstablishmentProfile => ({
  id: row.id,
  type: row.type,
  name: row.name,
  photoUrl: row.photoUrl,
  description: row.description,
  address: row.address,
  lat: row.lat,
  lng: row.lng,
  phone: row.phone,
  website: row.website,
  dogs,
});

export async function getEstablishments(type: EstablishmentType): Promise<EstablishmentProfile[]> {
  const db = getDb();
  const [rows, dogs] = await Promise.all([
    db.select().from(establishments).where(eq(establishments.type, type)),
    type === "adoption"
      ? db.select().from(adoptableDogs).where(eq(adoptableDogs.status, "available")).orderBy(asc(adoptableDogs.id))
      : [],
  ]);
  return rows.map((row) => toProfile(row, dogs.filter((dog) => dog.establishmentId === row.id).map(toDog)));
}

export async function findEstablishment(id: number): Promise<EstablishmentProfile | null> {
  const db = getDb();
  const [row] = await db.select().from(establishments).where(eq(establishments.id, id));
  if (!row) return null;
  const dogs = await db
    .select()
    .from(adoptableDogs)
    .where(and(eq(adoptableDogs.establishmentId, id), eq(adoptableDogs.status, "available")))
    .orderBy(asc(adoptableDogs.id));
  return toProfile(row, dogs.map(toDog));
}

export type NewEstablishment = Coordinates & {
  type: EstablishmentType;
  name: string;
  description: string | null;
  address: string;
  phone: string | null;
  website: string | null;
};

/** About 200 metres: far enough to catch a pin dropped on the wrong corner. */
const NEARBY = 0.002;

export async function saveEstablishment(place: NewEstablishment, storePhoto: () => Promise<string | null>) {
  const assertNew = async (db: Pick<ReturnType<typeof getDb>, "select">) => {
    const nearby = await db
      .select({ name: establishments.name })
      .from(establishments)
      .where(
        and(
          eq(establishments.type, place.type),
          between(establishments.lat, place.lat - NEARBY, place.lat + NEARBY),
          between(establishments.lng, place.lng - NEARBY, place.lng + NEARBY),
        ),
      );
    if (nearby.some(({ name }) => comparableName(name) === comparableName(place.name))) {
      throw new FormRejected("duplicate");
    }
  };

  await assertNew(getDb());
  const photoUrl = await storePhoto();
  // Checked again while holding the write lock, in case two people send the same place at once.
  return getDb().transaction(
    async (tx) => {
      await assertNew(tx);
      const [row] = await tx.insert(establishments).values({ ...place, photoUrl }).returning();
      await tx.insert(submissions).values({
        kind: "establishment_created",
        establishmentId: row.id,
        data: { ...place, photoUrl },
      });
      return toProfile(row, []);
    },
    { behavior: "immediate" },
  );
}

export type NewAdoptableDog = {
  establishmentId: number;
  name: string;
  breed: string | null;
  gender: Gender;
  age: string | null;
  description: string | null;
};

export async function saveAdoptableDog(dog: NewAdoptableDog, storePhoto: () => Promise<string | null>) {
  const centre = await findEstablishment(dog.establishmentId);
  if (centre?.type !== "adoption") throw new FormRejected("missing");
  const photoUrl = await storePhoto();
  if (!photoUrl) throw new FormRejected("photoRequired");
  return getDb().transaction(
    async (tx) => {
      const [row] = await tx.insert(adoptableDogs).values({ ...dog, photoUrl }).returning();
      await tx.insert(submissions).values({
        kind: "adoptable_dog_created",
        establishmentId: dog.establishmentId,
        adoptableDogId: row.id,
        data: { ...dog, photoUrl },
      });
      return toDog(row);
    },
    { behavior: "immediate" },
  );
}

/** Takes the dog off the centre's list. The record stays, so an admin can put it back. */
export async function markAdopted(id: number) {
  await getDb().transaction(
    async (tx) => {
      const [dog] = await tx.select().from(adoptableDogs).where(eq(adoptableDogs.id, id));
      if (!dog) throw new FormRejected("missing");
      if (dog.status === "adopted") return;
      await tx.update(adoptableDogs).set({ status: "adopted", updatedAt: new Date() }).where(eq(adoptableDogs.id, id));
      await tx.insert(submissions).values({
        kind: "adoptable_dog_adopted",
        establishmentId: dog.establishmentId,
        adoptableDogId: id,
        data: { status: "adopted" },
        previous: dog,
      });
    },
    { behavior: "immediate" },
  );
}
