export const MIN_PASSWORD = 10;
export const MAX_PASSWORD = 128;
export const MAX_ORGANIZATION_PHOTOS = 6;

export type Donation = {
  info: string | null;
  bankName: string | null;
  accountHolder: string | null;
  iban: string | null;
  instructions: string | null;
};

/** What everyone can see. */
export type OrganizationProfile = {
  id: number;
  name: string;
  shortDescription: string;
  description: string;
  logoUrl: string | null;
  photos: string[];
  email: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  facebook: string | null;
  instagram: string | null;
  otherLink: string | null;
  volunteering: string | null;
  donation: Donation | null;
};

export type OrganizationStatus = "pending" | "approved" | "rejected";

/** Changes an approved organization made that visitors can't see until an admin agrees. */
export type PendingChanges = { name: string; donation: Donation | null };

/** What the organization itself and admins can see. */
export type ManagedOrganization = OrganizationProfile & {
  status: OrganizationStatus;
  pending: PendingChanges | null;
  adminNote: string | null;
  /** Changes on every save, so an admin can only approve exactly what they looked at. */
  version: number;
};

/** Checks the control digits, so a mistyped account number is caught before anyone sends money to it. */
export function parseIban(input: string): string | null {
  const iban = input.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return null;
  if (iban.startsWith("GE") && iban.length !== 22) return null;
  let remainder = 0;
  for (const char of iban.slice(4) + iban.slice(0, 4)) {
    for (const digit of parseInt(char, 36).toString()) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1 ? iban : null;
}

export const formatIban = (iban: string) => iban.replace(/(.{4})(?=.)/g, "$1 ");

export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(value);

/** True when a link really belongs to the given site, for example facebook.com. */
export function isLinkTo(link: string, site: string) {
  const { hostname } = new URL(link);
  return hostname === site || hostname.endsWith(`.${site}`);
}
