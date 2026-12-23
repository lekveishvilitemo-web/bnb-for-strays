import { z } from "zod";
import { isEmail, MAX_PASSWORD, MIN_PASSWORD } from "@/lib/organizations";
import { getAuth } from "@/server/auth";
import { FormRejected } from "@/server/form-rejected";
import { handleForm, text } from "@/server/forms";
import { addressOf, withinLimit } from "@/server/spam-check";

const schema = z.object({ name: text(120), email: text(200), password: z.string().max(1000) });

export const POST = (request: Request) =>
  handleForm(
    request,
    schema,
    ({ name, email, password }) => {
      if (!name) throw new FormRejected("nameRequired");
      if (!email || !isEmail(email)) throw new FormRejected("emailInvalid");
      if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) throw new FormRejected("passwordLength");
      return { name, email: email.toLowerCase(), password };
    },
    async (body) => {
      try {
        const { headers } = await getAuth().api.signUpEmail({ body, returnHeaders: true });
        return Response.json({ role: "organization" }, { status: 201, headers: { "Set-Cookie": headers.get("set-cookie") ?? "" } });
      } catch (error) {
        const code = (error as { body?: { code?: string } }).body?.code ?? "";
        if (code.startsWith("USER_ALREADY_EXISTS")) throw new FormRejected("emailTaken");
        if (code === "INVALID_EMAIL") throw new FormRejected("emailInvalid");
        throw error;
      }
    },
    { limit: () => withinLimit("register", addressOf(request), 5, 60 * 60 * 1000) },
  );
