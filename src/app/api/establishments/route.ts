import { z } from "zod";
import { establishmentTypes, isPhone, parseWebsite } from "@/lib/establishments";
import { saveEstablishment, type NewEstablishment } from "@/server/establishments";
import { FormRejected } from "@/server/form-rejected";
import { coordinate, handleForm, readLocation, text } from "@/server/forms";

const schema = z.object({
  type: z.enum(establishmentTypes),
  name: text(120),
  description: text(1500),
  address: text(200),
  phone: text(30),
  website: text(300),
  lat: coordinate,
  lng: coordinate,
});

function readPlace({ type, name, description, address, phone, website, lat, lng }: z.infer<typeof schema>): NewEstablishment {
  if (!name) throw new FormRejected("nameRequired");
  const location = readLocation({ lat, lng });
  if (!location) throw new FormRejected("locationRequired");
  if (!address) throw new FormRejected("addressRequired");
  if (phone && !isPhone(phone)) throw new FormRejected("phoneInvalid");
  const link = website && parseWebsite(website);
  if (website && !link) throw new FormRejected("websiteInvalid");
  return { type, name, description, address, phone, website: link, ...location };
}

export const POST = (request: Request) =>
  handleForm(request, schema, readPlace, async (place, photo) =>
    Response.json(await saveEstablishment(place, photo.store), { status: 201 }),
  );
