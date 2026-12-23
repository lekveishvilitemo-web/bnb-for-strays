import { z } from "zod";
import { getAuth } from "@/server/auth";
import { FormRejected } from "@/server/form-rejected";
import { handleForm, text } from "@/server/forms";
import { addressOf, withinLimit } from "@/server/spam-check";

const schema = z.object({ email: text(200), password: z.string().max(1000) });
const WINDOW_MS = 15 * 60 * 1000;

export const POST = (request: Request) =>
  handleForm(
    request,
    schema,
    ({ email, password }) => {
      if (!email || !password) throw new FormRejected("loginFailed");
      return { email: email.toLowerCase(), password };
    },
    async (body) => {
      // Slows down password guessing against one account from many connections.
      if (!(await withinLimit("login-email", body.email, 10, WINDOW_MS))) throw new FormRejected("tooManyLogins");
      try {
        const { headers, response } = await getAuth().api.signInEmail({ body, returnHeaders: true });
        const { role } = response.user as { role?: string };
        return Response.json(
          { role: role === "admin" ? "admin" : "organization" },
          { headers: { "Set-Cookie": headers.get("set-cookie") ?? "" } },
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // The same message whether the email or the password is wrong.
        if (status && status < 500) throw new FormRejected("loginFailed");
        throw error;
      }
    },
    {
      limit: async () => {
        if (!(await withinLimit("login", addressOf(request), 20, WINDOW_MS))) throw new FormRejected("tooManyLogins");
        return true;
      },
    },
  );
