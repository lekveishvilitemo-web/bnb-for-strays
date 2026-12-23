import "server-only";
import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { MAX_PASSWORD, MIN_PASSWORD } from "@/lib/organizations";
import { getDb } from "./db";
import { accounts, sessions, users, verifications } from "./db/schema";

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.VERCEL) throw new Error("AUTH_SECRET is missing in the Vercel project settings.");
  return "local-development-only-not-used-on-the-live-site";
}

const createAuth = () =>
  betterAuth({
    appName: "BnB For Strays",
    baseURL: process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000",
    secret: secret(),
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema: { user: users, session: sessions, account: accounts, verification: verifications },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: MIN_PASSWORD, maxPasswordLength: MAX_PASSWORD },
    user: {
      additionalFields: {
        // input: false means nobody can choose their own role when signing up.
        role: { type: "string", required: true, defaultValue: "organization", input: false },
      },
    },
    session: { expiresIn: 7 * 24 * 60 * 60, disableSessionRefresh: true },
    // The site has its own limits, shared between Vercel servers. See the account routes.
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
  });

let instance: ReturnType<typeof createAuth> | undefined;
export const getAuth = () => (instance ??= createAuth());

export type Role = "organization" | "admin";
export type Member = { id: string; name: string; email: string; role: Role };

/** The signed-in person, read from the database on every request. */
export async function getMember(): Promise<Member | null> {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role === "admin" ? "admin" : "organization" };
}

/** Gives an organization a new password to pass on, and signs it out everywhere. */
export async function resetPassword(userId: string) {
  const password = randomBytes(12).toString("base64url");
  const hash = await hashPassword(password);
  await getDb().transaction(async (tx) => {
    await tx
      .update(accounts)
      .set({ password: hash, updatedAt: new Date() })
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "credential")));
    await tx.delete(sessions).where(eq(sessions.userId, userId));
  });
  return password;
}
