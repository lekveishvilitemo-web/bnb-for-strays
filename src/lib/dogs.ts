export const genders = ["male", "female", "unknown"] as const;
export type Gender = (typeof genders)[number];

export const statuses = ["active", "adopted", "deceased"] as const;
export type DogStatus = (typeof statuses)[number];

export type DogProfile = {
  id: number;
  tagNumber: string | null;
  internalId: string | null;
  photoUrl: string;
  breed: string | null;
  description: string | null;
  gender: Gender;
  temperament: string | null;
  health: string | null;
  comments: string | null;
  lat: number;
  lng: number;
  areaName: string | null;
  lastSeenAt: number;
  status: DogStatus;
};

export const dogIdentifier = (dog: Pick<DogProfile, "tagNumber" | "internalId">) =>
  dog.tagNumber ?? dog.internalId ?? "";

export type Identifier = { type: "tag" | "internal"; value: string };

export const formatInternalId = (number: number) => `BNB-${String(number).padStart(6, "0")}`;

/**
 * Turns what a person typed into one standard form, so "ab-123" and "AB 123"
 * are the same tag. Returns null when it cannot be a valid number.
 */
export function parseIdentifier(input: string): Identifier | null {
  const value = input.trim().toUpperCase().replace(/[\s\-._/]+/g, "");
  if (value.startsWith("BNB")) {
    const number = /^BNB(\d{1,9})$/.exec(value)?.[1];
    return number && Number(number) > 0
      ? { type: "internal", value: formatInternalId(Number(number)) }
      : null;
  }
  return /^[A-Z0-9]{2,20}$/.test(value) ? { type: "tag", value } : null;
}

export const reportErrors = [
  "invalidIdentifier",
  "unknownId",
  "tagTaken",
  "photoRequired",
  "photoInvalid",
  "photoTooLarge",
  "locationRequired",
  "locationOutside",
  "tooMany",
  "spam",
  "invalid",
  "server",
] as const;
export type ReportError = (typeof reportErrors)[number];

export type ReportResult = { outcome: "created" | "updated"; dog: DogProfile };
