import "server-only";
import { z } from "zod";
import { genders } from "@/lib/dogs";
import { establishmentTypes, isPhone, parseWebsite } from "@/lib/establishments";
import type { NewAdoptableDog, NewEstablishment } from "./establishments";
import { FormRejected } from "./form-rejected";
import { coordinate, optional, readLocation, text } from "./forms";

// Shared by the public forms and the admin editor, so both follow the same rules.

export const placeSchema = z.object({
  type: z.enum(establishmentTypes),
  name: text(120),
  description: text(1500),
  address: text(200),
  phone: text(30),
  website: text(300),
  lat: coordinate,
  lng: coordinate,
});

export function readPlace({ type, name, description, address, phone, website, lat, lng }: z.infer<typeof placeSchema>): NewEstablishment {
  if (!name) throw new FormRejected("nameRequired");
  const location = readLocation({ lat, lng });
  if (!location) throw new FormRejected("locationRequired");
  if (!address) throw new FormRejected("addressRequired");
  if (phone && !isPhone(phone)) throw new FormRejected("phoneInvalid");
  const link = website && parseWebsite(website);
  if (website && !link) throw new FormRejected("websiteInvalid");
  return { type, name, description, address, phone, website: link, ...location };
}

export const adoptableDogSchema = z.object({
  establishmentId: z.coerce.number().int().positive(),
  name: text(80),
  breed: text(80),
  gender: optional(z.enum(genders)),
  age: text(60),
  description: text(600),
});

export function readAdoptableDog({ establishmentId, name, breed, gender, age, description }: z.infer<typeof adoptableDogSchema>): NewAdoptableDog {
  if (!name) throw new FormRejected("nameRequired");
  return { establishmentId, name, breed, gender: gender ?? "unknown", age, description };
}
