// Creates or updates the database tables. Safe to run repeatedly.
import { mkdirSync } from "node:fs";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

async function main() {
  const url = process.env.TURSO_DATABASE_URL ?? "file:data/local.db";
  if (url.startsWith("file:")) mkdirSync("data", { recursive: true });
  const db = drizzle({ connection: { url, authToken: process.env.TURSO_AUTH_TOKEN } });
  await migrate(db, { migrationsFolder: "drizzle" });
  db.$client.close();
  console.log(`Database ready: ${url.startsWith("file:") ? url : "Turso"}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
