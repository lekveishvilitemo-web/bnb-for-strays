import { saveEstablishment } from "@/server/establishments";
import { handleForm } from "@/server/forms";
import { placeSchema, readPlace } from "@/server/place-forms";

export const POST = (request: Request) =>
  handleForm(request, placeSchema, readPlace, async (place, photo) =>
    Response.json(await saveEstablishment(place, photo.store), { status: 201 }),
  );
