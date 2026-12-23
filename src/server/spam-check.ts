import "server-only";
import { createHmac } from "node:crypto";
import { createChallenge, verifySolution } from "altcha-lib/v1";
import { allowRequest } from "./rate-limit";

const CHALLENGE_MS = 10 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const REPORTS_PER_HOUR = 10;

function secret() {
  if (process.env.FORM_SECRET) return process.env.FORM_SECRET;
  if (process.env.VERCEL) throw new Error("FORM_SECRET is missing in the Vercel project settings.");
  return "local-development-only";
}

/** A small calculation the visitor's browser does by itself. Cheap once, costly for mass spam. */
export const newChallenge = () =>
  createChallenge({
    hmacKey: secret(),
    maxnumber: 40_000,
    expires: new Date(Date.now() + CHALLENGE_MS),
  });

export async function passesChallenge(payload: string) {
  try {
    if (!(await verifySolution(payload, secret()))) return false;
    const { signature } = JSON.parse(Buffer.from(payload, "base64").toString("utf8"));
    // Each solved challenge works once.
    return await allowRequest(`challenge:${signature}`, 1, CHALLENGE_MS);
  } catch {
    return false;
  }
}

export const addressOf = (request: Request) => request.headers.get("x-real-ip") ?? "local";

/** Counts attempts per person. Only a scrambled form of the address or email is stored. */
export function withinLimit(kind: string, who: string, limit: number, windowMs: number) {
  const hash = createHmac("sha256", secret()).update(who).digest("base64url").slice(0, 22);
  return allowRequest(`${kind}:${hash}`, limit, windowMs);
}

export const withinReportLimit = (request: Request) =>
  withinLimit("report", addressOf(request), REPORTS_PER_HOUR, HOUR_MS);
