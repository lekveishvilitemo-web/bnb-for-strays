import { saveAdoptableDog } from "@/server/establishments";
import { FormRejected } from "@/server/form-rejected";
import { handleForm } from "@/server/forms";
import { adoptableDogSchema, readAdoptableDog } from "@/server/place-forms";

export const POST = (request: Request) =>
  handleForm(request, adoptableDogSchema, readAdoptableDog, async (dog, photo) => {
    if (!photo.given) throw new FormRejected("photoRequired");
    return Response.json(await saveAdoptableDog(dog, photo.store), { status: 201 });
  });
