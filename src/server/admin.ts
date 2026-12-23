import "server-only";
import { and, count, desc, eq, gt, inArray, isNotNull, isNull, like, or } from "drizzle-orm";
import type { DogStatus, Gender } from "@/lib/dogs";
import { roundToStreet, type Coordinates } from "@/lib/map";
import { getDb } from "./db";
import { adoptableDogs, dogs, establishments, organizations, submissions } from "./db/schema";
import { nextInternalId } from "./dogs";
import type { NewAdoptableDog, NewEstablishment } from "./establishments";
import { FormRejected } from "./form-rejected";
import { discardPhoto } from "./photos";

const PAGE_SIZE = 30;
type StorePhoto = () => Promise<string | null>;

/** Finds every stored photo mentioned in saved records, so deleting something leaves no picture behind. */
function photoUrls(...records: unknown[]) {
  const urls = records.map((record) => (record as { photoUrl?: unknown } | null)?.photoUrl);
  return new Set(urls.filter((url): url is string => typeof url === "string" && !url.startsWith("/brand/")));
}

async function discardAll(urls: Set<string>) {
  for (const url of urls) await discardPhoto(url);
}

export async function getSubmissions(page: number) {
  const db = getDb();
  const rows = await db
    .select({
      submission: submissions,
      tagNumber: dogs.tagNumber,
      internalId: dogs.internalId,
      placeName: establishments.name,
      adoptableName: adoptableDogs.name,
      organizationName: organizations.name,
    })
    .from(submissions)
    .leftJoin(dogs, eq(dogs.id, submissions.dogId))
    .leftJoin(establishments, eq(establishments.id, submissions.establishmentId))
    .leftJoin(adoptableDogs, eq(adoptableDogs.id, submissions.adoptableDogId))
    .leftJoin(organizations, eq(organizations.id, submissions.organizationId))
    .orderBy(desc(submissions.id))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);
  return {
    hasMore: rows.length > PAGE_SIZE,
    items: rows.slice(0, PAGE_SIZE).map(({ submission, ...names }) => ({
      ...submission,
      data: submission.data as Record<string, unknown>,
      name: names.tagNumber ?? names.internalId ?? names.adoptableName ?? names.placeName ?? names.organizationName ?? "",
      canUndo: Boolean(submission.previous) && !submission.undoneAt,
    })),
  };
}

export async function countWaiting() {
  const [row] = await getDb()
    .select({ total: count() })
    .from(organizations)
    .where(or(eq(organizations.status, "pending"), and(eq(organizations.status, "approved"), isNotNull(organizations.pending))));
  return row.total;
}

/** Puts a dog back to how it was before a report. Only the newest report can be undone, so later ones are never lost. */
export async function undoSubmission(id: number) {
  await getDb().transaction(
    async (tx) => {
      const [entry] = await tx.select().from(submissions).where(eq(submissions.id, id));
      if (!entry?.previous || entry.undoneAt) throw new FormRejected("missing");
      const target = entry.dogId
        ? eq(submissions.dogId, entry.dogId)
        : eq(submissions.adoptableDogId, entry.adoptableDogId ?? -1);
      const later = await tx
        .select({ id: submissions.id })
        .from(submissions)
        .where(and(target, gt(submissions.id, id), isNull(submissions.undoneAt)))
        .limit(1);
      if (later.length) throw new FormRejected("undoNewer");

      const now = new Date();
      if (entry.dogId) {
        const { id: _id, lastSeenAt, createdAt: _created, updatedAt: _updated, ...before } =
          entry.previous as typeof dogs.$inferSelect;
        void [_id, _created, _updated];
        await tx
          .update(dogs)
          .set({ ...before, lastSeenAt: new Date(lastSeenAt), updatedAt: now })
          .where(eq(dogs.id, entry.dogId));
      } else {
        const { status } = entry.previous as typeof adoptableDogs.$inferSelect;
        await tx
          .update(adoptableDogs)
          .set({ status, updatedAt: now })
          .where(eq(adoptableDogs.id, entry.adoptableDogId ?? -1));
      }
      await tx.update(submissions).set({ undoneAt: now }).where(eq(submissions.id, id));
    },
    { behavior: "immediate" },
  );
}

const contains = (query: string) => `%${query.replace(/[%_]/g, "")}%`;

export function searchDogs(query: string) {
  const text = contains(query);
  const compact = contains(query.replace(/[\s./]+/g, ""));
  return getDb()
    .select()
    .from(dogs)
    .where(
      query
        ? or(like(dogs.tagNumber, compact.replace(/-/g, "")), like(dogs.internalId, compact), like(dogs.breed, text), like(dogs.areaName, text))
        : undefined,
    )
    .orderBy(desc(dogs.updatedAt))
    .limit(100);
}

export function searchPlaces(query: string) {
  const text = contains(query);
  return getDb()
    .select()
    .from(establishments)
    .where(query ? or(like(establishments.name, text), like(establishments.address, text)) : undefined)
    .orderBy(desc(establishments.updatedAt))
    .limit(100);
}

export type DogEdit = {
  tagNumber: string | null;
  breed: string | null;
  description: string | null;
  gender: Gender;
  temperament: string | null;
  health: string | null;
  comments: string | null;
  areaName: string | null;
  status: DogStatus;
  location: Coordinates;
};

export async function editDog(id: number, { location, ...edit }: DogEdit, storePhoto: StorePhoto) {
  const [exists] = await getDb().select({ id: dogs.id }).from(dogs).where(eq(dogs.id, id));
  if (!exists) throw new FormRejected("missing");
  const photoUrl = await storePhoto();
  await getDb().transaction(
    async (tx) => {
      const [dog] = await tx.select().from(dogs).where(eq(dogs.id, id));
      if (!dog) throw new FormRejected("missing");
      if (edit.tagNumber) {
        const [owner] = await tx.select({ id: dogs.id }).from(dogs).where(eq(dogs.tagNumber, edit.tagNumber));
        if (owner && owner.id !== id) throw new FormRejected("tagTaken");
      }
      // A dog must always have a number, so removing a mistyped tag creates one.
      const internalId = dog.internalId ?? (edit.tagNumber ? null : await nextInternalId(tx));
      await tx
        .update(dogs)
        .set({ ...edit, ...roundToStreet(location), internalId, photoUrl: photoUrl ?? dog.photoUrl, updatedAt: new Date() })
        .where(eq(dogs.id, id));
    },
    { behavior: "immediate" },
  );
}

export async function deleteDog(id: number) {
  const urls = await getDb().transaction(
    async (tx) => {
      const [dog] = await tx.select().from(dogs).where(eq(dogs.id, id));
      if (!dog) throw new FormRejected("missing");
      const history = await tx.select().from(submissions).where(eq(submissions.dogId, id));
      await tx.delete(submissions).where(eq(submissions.dogId, id));
      await tx.delete(dogs).where(eq(dogs.id, id));
      return photoUrls(dog, ...history.flatMap(({ data, previous }) => [data, previous]));
    },
    { behavior: "immediate" },
  );
  await discardAll(urls);
}

export async function editEstablishment(id: number, place: NewEstablishment, removePhoto: boolean, storePhoto: StorePhoto) {
  const [before] = await getDb().select().from(establishments).where(eq(establishments.id, id));
  if (!before) throw new FormRejected("missing");
  const newPhoto = await storePhoto();
  const photoUrl = newPhoto ?? (removePhoto ? null : before.photoUrl);
  await getDb()
    .update(establishments)
    // The kind of place stays the same, because only adoption centres can have dogs.
    .set({ ...place, type: before.type, photoUrl, updatedAt: new Date() })
    .where(eq(establishments.id, id));
  if (photoUrl !== before.photoUrl) await discardAll(photoUrls(before));
}

export async function deleteEstablishment(id: number) {
  const urls = await getDb().transaction(
    async (tx) => {
      const [place] = await tx.select().from(establishments).where(eq(establishments.id, id));
      if (!place) throw new FormRejected("missing");
      const residents = await tx.select().from(adoptableDogs).where(eq(adoptableDogs.establishmentId, id));
      await tx.delete(submissions).where(eq(submissions.establishmentId, id));
      if (residents.length) {
        await tx.delete(submissions).where(inArray(submissions.adoptableDogId, residents.map((dog) => dog.id)));
        await tx.delete(adoptableDogs).where(eq(adoptableDogs.establishmentId, id));
      }
      await tx.delete(establishments).where(eq(establishments.id, id));
      return photoUrls(place, ...residents);
    },
    { behavior: "immediate" },
  );
  await discardAll(urls);
}

export const listAdoptableDogs = (establishmentId: number) =>
  getDb().select().from(adoptableDogs).where(eq(adoptableDogs.establishmentId, establishmentId)).orderBy(desc(adoptableDogs.id));

export async function findAdoptableDog(id: number) {
  const [dog] = await getDb().select().from(adoptableDogs).where(eq(adoptableDogs.id, id));
  return dog ?? null;
}

export async function editAdoptableDog(
  id: number,
  { establishmentId: _centre, ...edit }: NewAdoptableDog,
  status: "available" | "adopted",
  storePhoto: StorePhoto,
) {
  void _centre;
  const before = await findAdoptableDog(id);
  if (!before) throw new FormRejected("missing");
  const photoUrl = await storePhoto();
  await getDb()
    .update(adoptableDogs)
    .set({ ...edit, status, photoUrl: photoUrl ?? before.photoUrl, updatedAt: new Date() })
    .where(eq(adoptableDogs.id, id));
  if (photoUrl) await discardAll(photoUrls(before));
}

export async function deleteAdoptableDog(id: number) {
  const dog = await getDb().transaction(
    async (tx) => {
      const [found] = await tx.select().from(adoptableDogs).where(eq(adoptableDogs.id, id));
      if (!found) throw new FormRejected("missing");
      await tx.delete(submissions).where(eq(submissions.adoptableDogId, id));
      await tx.delete(adoptableDogs).where(eq(adoptableDogs.id, id));
      return found;
    },
    { behavior: "immediate" },
  );
  await discardAll(photoUrls(dog));
}
