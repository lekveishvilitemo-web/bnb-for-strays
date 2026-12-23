// Creates the admin login from ADMIN_EMAIL and ADMIN_PASSWORD, which are never stored in the code.
// Runs on every deployment. Changing either setting and deploying again changes the login.
import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, eq, ne } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { accounts, sessions, users } from "../src/server/db/schema";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) return console.log("No admin login set up (ADMIN_EMAIL and ADMIN_PASSWORD are empty).");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("ADMIN_EMAIL must be a valid email address.");
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error("ADMIN_PASSWORD must have between 12 and 128 characters.");
  }

  const url = process.env.TURSO_DATABASE_URL ?? "file:data/local.db";
  const db = drizzle({ connection: { url, authToken: process.env.TURSO_AUTH_TOKEN } });
  await db.transaction(async (tx) => {
    // Anyone who was admin under an earlier ADMIN_EMAIL loses access.
    const former = await tx.select().from(users).where(and(eq(users.role, "admin"), ne(users.email, email)));
    for (const user of former) {
      await tx.update(users).set({ role: "organization" }).where(eq(users.id, user.id));
      await tx.delete(sessions).where(eq(sessions.userId, user.id));
    }

    const now = new Date();
    const [existing] = await tx.select().from(users).where(eq(users.email, email));
    const id = existing?.id ?? randomUUID();
    if (!existing) {
      await tx.insert(users).values({ id, name: "Admin", email, role: "admin", createdAt: now, updatedAt: now });
    } else if (existing.role !== "admin") {
      await tx.update(users).set({ role: "admin", updatedAt: now }).where(eq(users.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
    }

    const login = and(eq(accounts.userId, id), eq(accounts.providerId, "credential"));
    const [account] = await tx.select().from(accounts).where(login);
    if (!account) {
      await tx.insert(accounts).values({
        id: randomUUID(),
        accountId: id,
        providerId: "credential",
        userId: id,
        password: await hashPassword(password),
        createdAt: now,
        updatedAt: now,
      });
    } else if (!account.password || !(await verifyPassword({ hash: account.password, password }))) {
      await tx.update(accounts).set({ password: await hashPassword(password), updatedAt: now }).where(login);
      await tx.delete(sessions).where(eq(sessions.userId, id));
    }
  });
  db.$client.close();
  console.log("Admin login ready.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
