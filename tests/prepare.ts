// Builds a throwaway database for automated tests. Never touches real data.
import { mkdirSync, rmSync } from "node:fs";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { dogs, establishments } from "../src/server/db/schema";

const TEST_DATABASE = "data/test.db";

async function main() {
  mkdirSync("data", { recursive: true });
  for (const suffix of ["", "-wal", "-shm"]) rmSync(TEST_DATABASE + suffix, { force: true });
  rmSync("data/test-uploads", { recursive: true, force: true });
  const db = drizzle({ connection: { url: `file:${TEST_DATABASE}` } });
  await migrate(db, { migrationsFolder: "drizzle" });

  const photoUrl = "/brand/logo.svg";
  const lastSeenAt = new Date("2026-12-01T10:00:00Z");
  await db.insert(dogs).values([
    { tagNumber: "TESTACTIVE", photoUrl, breed: "TEST breed", areaName: "TEST area", lat: 41.72, lng: 44.75, lastSeenAt },
    { internalId: "BNB-900001", photoUrl, lat: 42.27, lng: 42.7, lastSeenAt, status: "adopted" },
    { internalId: "BNB-900002", photoUrl, lat: 41.65, lng: 41.64, lastSeenAt, status: "deceased" },
  ]);
  await db.insert(establishments).values([
    { type: "vet", name: "TEST vet", address: "TEST address", lat: 42.27, lng: 42.7 },
    { type: "petshop", name: "TEST shop", address: "TEST address", lat: 41.65, lng: 41.64 },
  ]);

  // The database itself must refuse a second dog with the same ear tag, and a dog with no ID.
  for (const bad of [{ tagNumber: "TESTACTIVE" }, {}]) {
    const accepted = await db
      .insert(dogs)
      .values({ ...bad, photoUrl, lat: 41.7, lng: 44.8, lastSeenAt })
      .then(() => true, () => false);
    if (accepted) throw new Error(`Database accepted an invalid dog: ${JSON.stringify(bad)}`);
  }
  db.$client.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
