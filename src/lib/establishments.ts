import type { Gender } from "./dogs";
import type { Category } from "./map";

export const establishmentTypes = ["vet", "petshop", "adoption"] as const;
export type EstablishmentType = (typeof establishmentTypes)[number];

export const typeCategory = { vet: "vets", petshop: "petshops", adoption: "adoption" } as const satisfies Record<
  EstablishmentType,
  Category
>;

export type AdoptableDog = {
  id: number;
  name: string;
  photoUrl: string;
  breed: string | null;
  gender: Gender;
  age: string | null;
  description: string | null;
};

export type EstablishmentProfile = {
  id: number;
  type: EstablishmentType;
  name: string;
  photoUrl: string | null;
  description: string | null;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  website: string | null;
  /** Dogs looking for a home. Only adoption centres have any. */
  dogs: AdoptableDog[];
};

export const isPhone = (value: string) => /^[+\d][\d\s()\-]{2,29}$/.test(value);

/** Accepts "example.ge" as well as a full link. Returns null for anything that isn't a normal web address. */
export function parseWebsite(input: string): string | null {
  const value = input.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`);
    const isWeb = url.protocol === "https:" || url.protocol === "http:";
    return isWeb && !url.username && /[^.]\.[^.]{2,}$/.test(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

/** "Vet-Clinic No. 1" and "vet clinic no 1" count as the same name. */
export const comparableName = (name: string) => name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
