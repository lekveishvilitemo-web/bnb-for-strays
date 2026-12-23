import { z } from "zod";
import { getAuth } from "@/server/auth";
import { handleForm } from "@/server/forms";

export const POST = (request: Request) =>
  handleForm(
    request,
    z.object({}),
    () => null,
    async () => {
      const { headers } = await getAuth().api.signOut({ headers: request.headers, returnHeaders: true });
      const response = Response.json({ ok: true });
      for (const cookie of headers.getSetCookie()) response.headers.append("Set-Cookie", cookie);
      return response;
    },
    { limit: async () => true },
  );
