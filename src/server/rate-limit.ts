import "server-only";
import { lt, sql } from "drizzle-orm";
import { getDb } from "./db";
import { rateLimits } from "./db/schema";

/** Counts one attempt and reports whether it is within the limit. */
export async function allowRequest(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const db = getDb();
  const [row] = await db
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
  if (Math.random() < 0.05) await db.delete(rateLimits).where(lt(rateLimits.resetsAt, now));
  return row.count <= limit;
}
