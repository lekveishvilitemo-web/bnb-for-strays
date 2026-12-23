import { z } from "zod";
import { MAX_PASSWORD, MIN_PASSWORD } from "@/lib/organizations";
import { getAuth } from "@/server/auth";
import { FormRejected } from "@/server/form-rejected";
import { handleMemberForm } from "@/server/member-forms";

const schema = z.object({ currentPassword: z.string().max(1000), newPassword: z.string().max(1000) });

export const POST = (request: Request) =>
  handleMemberForm(
    request,
    "organization",
    schema,
    (body) => {
      const { length } = body.newPassword;
      if (length < MIN_PASSWORD || length > MAX_PASSWORD) throw new FormRejected("passwordLength");
      return body;
    },
    async (body, member) => {
      // The admin password is set in the Vercel project settings instead.
      if (member.role === "admin") throw new FormRejected("forbidden");
      const auth = getAuth();
      try {
        await auth.api.changePassword({ body, headers: request.headers });
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status && status < 500) throw new FormRejected("passwordWrong");
        throw error;
      }
      await auth.api.revokeOtherSessions({ headers: request.headers });
    },
  );
