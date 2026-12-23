import "server-only";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

let instance: LibSQLDatabase<typeof schema> | undefined;

/** Turso when configured, otherwise a local file for development. */
export function getDb() {
  if (!instance) {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url && process.env.VERCEL) {
      throw new Error("TURSO_DATABASE_URL is missing in the Vercel project settings.");
    }
    instance = drizzle({
      connection: {
        url: url ?? "file:data/local.db",
        authToken: process.env.TURSO_AUTH_TOKEN,
        timeout: 5000, // Local files only: wait for another write to finish.
      },
      schema,
    });
  }
  return instance;
}
