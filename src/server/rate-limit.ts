import "server-only";
import { sql } from "drizzle-orm";
import { getDb } from "./db";
import { rateLimits } from "./db/schema";

/** Counts one attempt and reports whether it is within the limit. */
export async function allowRequest(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const [row] = await getDb()
    .insert(rateLimits)
    .values({ key, count: 1, resetsAt: now + windowMs })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${rateLimits.resetsAt} <= ${now} then 1 else ${rateLimits.count} + 1 end`,
        resetsAt: sql`case when ${rateLimits.resetsAt} <= ${now} then ${now + windowMs} else ${rateLimits.resetsAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  return row.count <= limit;
}
