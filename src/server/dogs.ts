import "server-only";
import { eq, sql } from "drizzle-orm";
import {
  formatInternalId,
  type DogProfile,
  type DogStatus,
  type Gender,
  type Identifier,
  type ReportResult,
} from "@/lib/dogs";
import { roundToStreet, type Coordinates } from "@/lib/map";
import { getDb } from "./db";
import { counters, dogs, submissions } from "./db/schema";
import { FormRejected } from "./form-rejected";

type DogRow = typeof dogs.$inferSelect;

export function toProfile(row: DogRow): DogProfile {
  return {
    id: row.id,
    tagNumber: row.tagNumber,
    internalId: row.internalId,
    photoUrl: row.photoUrl,
    breed: row.breed,
    description: row.description,
    gender: row.gender,
    temperament: row.temperament,
    health: row.health,
    comments: row.comments,
    lat: row.lat,
    lng: row.lng,
    areaName: row.areaName,
    lastSeenAt: row.lastSeenAt.getTime(),
    status: row.status,
  };
}

const matches = (identifier: Identifier) =>
  eq(identifier.type === "tag" ? dogs.tagNumber : dogs.internalId, identifier.value);

export async function findDog(identifier: Identifier) {
  const row = await getDb().query.dogs.findFirst({ where: matches(identifier) });
  return row ? toProfile(row) : null;
}

export async function findDogById(id: number) {
  const row = await getDb().query.dogs.findFirst({ where: eq(dogs.id, id) });
  return row ? toProfile(row) : null;
}

export type DogReport = {
  identifier: Identifier | null;
  /** A physical tag being added to a dog that only had a generated ID. */
  addedTag: string | null;
  breed: string | null;
  description: string | null;
  gender: Gender | null;
  temperament: string | null;
  health: string | null;
  comments: string | null;
  areaName: string | null;
  location: Coordinates | null;
  status: DogStatus | null;
};

/** Checks that need no photo, so a bad report is refused before anything is stored. */
export function assertComplete(report: DogReport, exists: boolean, hasPhoto: boolean) {
  if (!exists && report.identifier?.type === "internal") throw new FormRejected("unknownId");
  if (!exists && !hasPhoto) throw new FormRejected("photoRequired");
  const leavesMap = exists && (report.status === "adopted" || report.status === "deceased");
  if (!report.location && !leavesMap) throw new FormRejected("locationRequired");
}

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

export async function nextInternalId(tx: Transaction) {
  const [counter] = await tx
    .insert(counters)
    .values({ name: "dog", value: 1 })
    .onConflictDoUpdate({ target: counters.name, set: { value: sql`${counters.value} + 1` } })
    .returning();
  return formatInternalId(counter.value);
}

export async function saveDogReport(report: DogReport, photoUrl: string | null): Promise<ReportResult> {
  const location = report.location && roundToStreet(report.location);
  const now = new Date();

  // One write at a time: two people reporting the same new tag cannot create two dogs.
  return getDb().transaction(
    async (tx) => {
      const existing = report.identifier
        ? await tx.query.dogs.findFirst({ where: matches(report.identifier) })
        : undefined;
      assertComplete(report, Boolean(existing), Boolean(photoUrl));

      if (existing) {
        let tagNumber = existing.tagNumber;
        if (report.addedTag && report.addedTag !== tagNumber) {
          const owner = await tx.query.dogs.findFirst({ where: eq(dogs.tagNumber, report.addedTag) });
          if (tagNumber || owner) throw new FormRejected("tagTaken");
          tagNumber = report.addedTag;
        }
        // Empty answers leave the existing information unchanged.
        const [updated] = await tx
          .update(dogs)
          .set({
            tagNumber,
            photoUrl: photoUrl ?? existing.photoUrl,
            breed: report.breed ?? existing.breed,
            description: report.description ?? existing.description,
            gender: report.gender ?? existing.gender,
            temperament: report.temperament ?? existing.temperament,
            health: report.health ?? existing.health,
            comments: report.comments ?? existing.comments,
            status: report.status ?? existing.status,
            updatedAt: now,
            ...(location && { ...location, areaName: report.areaName, lastSeenAt: now }),
          })
          .where(eq(dogs.id, existing.id))
          .returning();
        await tx.insert(submissions).values({
          kind: "dog_updated",
          dogId: existing.id,
          data: { ...report, location, photoUrl },
          previous: existing,
        });
        return { outcome: "updated" as const, dog: toProfile(updated) };
      }

      const internalId = report.identifier ? null : await nextInternalId(tx);
      const [created] = await tx
        .insert(dogs)
        .values({
          tagNumber: report.identifier?.value ?? null,
          internalId,
          photoUrl: photoUrl!,
          breed: report.breed,
          description: report.description,
          gender: report.gender ?? "unknown",
          temperament: report.temperament,
          health: report.health,
          comments: report.comments,
          ...location!,
          areaName: report.areaName,
          lastSeenAt: now,
        })
        .returning();
      await tx.insert(submissions).values({
        kind: "dog_created",
        dogId: created.id,
        data: { ...report, location, photoUrl },
      });
      return { outcome: "created" as const, dog: toProfile(created) };
    },
    { behavior: "immediate" },
  );
}
