import { z } from "zod";
import { genders } from "@/lib/dogs";
import { saveAdoptableDog } from "@/server/establishments";
import { FormRejected } from "@/server/form-rejected";
import { handleForm, optional, text } from "@/server/forms";

const schema = z.object({
  establishmentId: z.coerce.number().int().positive(),
  name: text(80),
  breed: text(80),
  gender: optional(z.enum(genders)),
  age: text(60),
  description: text(600),
});

export const POST = (request: Request) =>
  handleForm(
    request,
    schema,
    ({ name, gender, ...answers }) => {
      if (!name) throw new FormRejected("nameRequired");
      return { ...answers, name, gender: gender ?? ("unknown" as const) };
    },
    async (dog, photo) => {
      if (!photo.given) throw new FormRejected("photoRequired");
      return Response.json(await saveAdoptableDog(dog, photo.store), { status: 201 });
    },
  );
