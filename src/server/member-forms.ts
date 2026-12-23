import "server-only";
import type { z } from "zod";
import { getMember, type Member, type Role } from "./auth";
import { FormRejected } from "./form-rejected";
import { handleForm, type SentPhoto } from "./forms";
import { withinLimit } from "./spam-check";

const HOUR_MS = 60 * 60 * 1000;

/** Like handleForm, but only for signed-in people. "organization" also lets admins in. */
export function handleMemberForm<S extends z.ZodObject, T>(
  request: Request,
  role: Role,
  schema: S,
  check: (fields: z.infer<S>) => T,
  save: (data: T, member: Member, photo: SentPhoto) => Promise<unknown>,
) {
  let member: Member;
  return handleForm(
    request,
    schema,
    check,
    async (data, photo) => Response.json((await save(data, member, photo)) ?? { ok: true }),
    {
      authorize: async () => {
        const found = await getMember();
        if (!found) throw new FormRejected("signedOut");
        if (role === "admin" && found.role !== "admin") throw new FormRejected("forbidden");
        member = found;
      },
      limit: async () => member.role === "admin" || withinLimit("member", member.id, 60, HOUR_MS),
    },
  );
}

export function readId(id: string) {
  if (!/^\d{1,9}$/.test(id)) throw new FormRejected("missing");
  return Number(id);
}
