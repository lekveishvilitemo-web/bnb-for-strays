import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { isPhone, parseWebsite } from "@/lib/establishments";
import {
  isEmail,
  isLinkTo,
  MAX_ORGANIZATION_PHOTOS,
  parseIban,
  type Donation,
  type ManagedOrganization,
  type OrganizationProfile,
} from "@/lib/organizations";
import type { Member } from "./auth";
import { getDb } from "./db";
import { accounts, organizations, sessions, submissions, users } from "./db/schema";
import { FormRejected } from "./form-rejected";
import { text } from "./forms";
import { discardPhoto } from "./photos";

type Row = typeof organizations.$inferSelect;

const toProfile = (row: Row): OrganizationProfile => ({
  id: row.id,
  name: row.name,
  shortDescription: row.shortDescription,
  description: row.description,
  logoUrl: row.logoUrl,
  photos: row.photos,
  email: row.email,
  phone: row.phone,
  address: row.address,
  website: row.website,
  facebook: row.facebook,
  instagram: row.instagram,
  otherLink: row.otherLink,
  volunteering: row.volunteering,
  donation: row.donation,
});

const toManaged = (row: Row): ManagedOrganization => ({
  ...toProfile(row),
  status: row.status,
  pending: row.pending,
  adminNote: row.adminNote,
  version: row.updatedAt.getTime(),
});

/** Only approved organizations, and never anything still waiting for approval. */
export async function getPublicOrganizations() {
  const rows = await getDb()
    .select()
    .from(organizations)
    .where(eq(organizations.status, "approved"))
    .orderBy(asc(organizations.name));
  return rows.map(toProfile);
}

export async function getManagedOrganizations() {
  const rows = await getDb().select().from(organizations).orderBy(desc(organizations.updatedAt));
  return rows.map(toManaged);
}

export async function findOwnOrganization(userId: string) {
  const [row] = await getDb().select().from(organizations).where(eq(organizations.ownerId, userId));
  return row ? toManaged(row) : null;
}

export async function findManagedOrganization(id: number) {
  const [row] = await getDb()
    .select({ organization: organizations, loginEmail: users.email })
    .from(organizations)
    .innerJoin(users, eq(users.id, organizations.ownerId))
    .where(eq(organizations.id, id));
  return row ? { ...toManaged(row.organization), loginEmail: row.loginEmail } : null;
}

export async function findOwnerId(id: number) {
  const [row] = await getDb().select({ ownerId: organizations.ownerId }).from(organizations).where(eq(organizations.id, id));
  if (!row) throw new FormRejected("missing");
  return row.ownerId;
}

export const organizationSchema = z.object({
  name: text(120),
  shortDescription: text(200),
  description: text(3000),
  email: text(200),
  phone: text(30),
  address: text(200),
  website: text(300),
  facebook: text(300),
  instagram: text(300),
  otherLink: text(300),
  volunteering: text(1500),
  donationInfo: text(1500),
  bankName: text(120),
  accountHolder: text(120),
  iban: text(50),
  donationInstructions: text(600),
  removePhoto: z.string(),
});

function readLink(value: string | null, site?: string) {
  if (!value) return null;
  const link = parseWebsite(value);
  if (!link || (site && !isLinkTo(link, site))) throw new FormRejected("linkInvalid");
  return link;
}

export function readOrganization(input: z.infer<typeof organizationSchema>) {
  const { name, shortDescription, description, email, phone, address, volunteering } = input;
  if (!name) throw new FormRejected("nameRequired");
  if (!shortDescription || !description) throw new FormRejected("descriptionRequired");
  if (!email && !phone) throw new FormRejected("contactRequired");
  if (email && !isEmail(email)) throw new FormRejected("emailInvalid");
  if (phone && !isPhone(phone)) throw new FormRejected("phoneInvalid");

  const { bankName, accountHolder } = input;
  if ([bankName, accountHolder, input.iban].some(Boolean) && !(bankName && accountHolder && input.iban)) {
    throw new FormRejected("bankIncomplete");
  }
  const iban = input.iban && parseIban(input.iban);
  if (input.iban && !iban) throw new FormRejected("ibanInvalid");
  const donation: Donation = {
    info: input.donationInfo,
    bankName,
    accountHolder,
    iban,
    instructions: input.donationInstructions,
  };

  return {
    name,
    shortDescription,
    description,
    email,
    phone,
    address,
    website: readLink(input.website),
    facebook: readLink(input.facebook, "facebook.com"),
    instagram: readLink(input.instagram, "instagram.com"),
    otherLink: readLink(input.otherLink),
    volunteering,
    donation: Object.values(donation).some(Boolean) ? donation : null,
    removePhoto: input.removePhoto === "yes",
  };
}

type Answers = ReturnType<typeof readOrganization>;

const sameDonation = (a: Donation | null, b: Donation | null) =>
  (["info", "bankName", "accountHolder", "iban", "instructions"] as const).every(
    (key) => (a?.[key] ?? null) === (b?.[key] ?? null),
  );

export async function createOrganization(owner: Member, answers: Answers, storePhoto: () => Promise<string | null>) {
  if (await findOwnOrganization(owner.id)) throw new FormRejected("changed");
  const logoUrl = await storePhoto();
  const { removePhoto: _unused, ...details } = answers;
  void _unused;
  const [row] = await getDb()
    .insert(organizations)
    .values({ ...details, ownerId: owner.id, logoUrl })
    .returning();
  return toManaged(row);
}

/** Finds an organization the person may change: their own, or any for an admin. */
export async function findEditable(id: number, member: Member) {
  const [row] = await getDb().select().from(organizations).where(eq(organizations.id, id));
  if (!row || (member.role !== "admin" && row.ownerId !== member.id)) throw new FormRejected("missing");
  return row;
}

export async function updateOrganization(
  id: number,
  member: Member,
  answers: Answers,
  storePhoto: () => Promise<string | null>,
) {
  await findEditable(id, member);
  const newLogo = await storePhoto();
  const { removePhoto, name, donation, ...open } = answers;

  const { updated, oldLogo } = await getDb().transaction(
    async (tx) => {
      const [row] = await tx.select().from(organizations).where(eq(organizations.id, id));
      if (!row) throw new FormRejected("missing");
      const logoUrl = newLogo ?? (removePhoto ? null : row.logoUrl);

      let reviewed: Partial<typeof organizations.$inferInsert>;
      if (member.role === "admin") {
        reviewed = { name, donation };
      } else if (row.status === "approved") {
        // Visitors keep seeing the approved name and bank details until an admin agrees.
        // Removing donation details needs no approval, so a wrong account can be taken down at once.
        const kept = donation ? row.donation : null;
        const waiting = name !== row.name || !sameDonation(donation, kept);
        reviewed = { donation: kept, pending: waiting ? { name, donation } : null, adminNote: null };
      } else {
        reviewed = { name, donation, status: "pending", adminNote: null };
      }

      const [saved] = await tx
        .update(organizations)
        .set({ ...open, ...reviewed, logoUrl, updatedAt: new Date() })
        .where(eq(organizations.id, id))
        .returning();
      if (member.role !== "admin") {
        await tx.insert(submissions).values({
          kind: "organization_updated",
          organizationId: id,
          data: { ...open, name, donation, logoUrl },
        });
      }
      return { updated: saved, oldLogo: row.logoUrl !== logoUrl ? row.logoUrl : null };
    },
    { behavior: "immediate" },
  );
  if (oldLogo) await discardPhoto(oldLogo);
  return toManaged(updated);
}

export async function addOrganizationPhoto(id: number, member: Member, storePhoto: () => Promise<string | null>) {
  const existing = await findEditable(id, member);
  if (existing.photos.length >= MAX_ORGANIZATION_PHOTOS) throw new FormRejected("photoLimit");
  const url = await storePhoto();
  if (!url) throw new FormRejected("photoInvalid");
  await getDb().transaction(
    async (tx) => {
      const [row] = await tx.select().from(organizations).where(eq(organizations.id, id));
      if (!row) throw new FormRejected("missing");
      if (row.photos.length >= MAX_ORGANIZATION_PHOTOS) throw new FormRejected("photoLimit");
      await tx
        .update(organizations)
        .set({ photos: [...row.photos, url], updatedAt: new Date() })
        .where(eq(organizations.id, id));
    },
    { behavior: "immediate" },
  );
}

export async function removeOrganizationPhoto(id: number, member: Member, url: string) {
  await findEditable(id, member);
  await getDb().transaction(
    async (tx) => {
      const [row] = await tx.select().from(organizations).where(eq(organizations.id, id));
      // Only a photo that belongs to this organization may be deleted.
      if (!row?.photos.includes(url)) throw new FormRejected("missing");
      await tx
        .update(organizations)
        .set({ photos: row.photos.filter((photo) => photo !== url), updatedAt: new Date() })
        .where(eq(organizations.id, id));
    },
    { behavior: "immediate" },
  );
  await discardPhoto(url);
}

export const decisions = ["approve", "reject", "approveChanges", "rejectChanges"] as const;
export type Decision = (typeof decisions)[number];

export async function reviewOrganization(id: number, decision: Decision, version: number, note: string | null) {
  await getDb().transaction(
    async (tx) => {
      const [row] = await tx.select().from(organizations).where(eq(organizations.id, id));
      if (!row) throw new FormRejected("missing");
      if (row.updatedAt.getTime() !== version) throw new FormRejected("changed");
      const changes = {
        approve: { status: "approved" as const, adminNote: null },
        reject: { status: "rejected" as const, adminNote: note },
        approveChanges: { ...row.pending, pending: null, adminNote: null },
        rejectChanges: { pending: null, adminNote: note },
      }[decision];
      await tx
        .update(organizations)
        .set({ ...changes, updatedAt: new Date() })
        .where(eq(organizations.id, id));
    },
    { behavior: "immediate" },
  );
}

/** Removes the organization, its photos and its login. */
export async function deleteOrganization(id: number) {
  const row = await getDb().transaction(
    async (tx) => {
      const [found] = await tx.select().from(organizations).where(eq(organizations.id, id));
      if (!found) throw new FormRejected("missing");
      await tx.delete(submissions).where(eq(submissions.organizationId, id));
      await tx.delete(organizations).where(eq(organizations.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, found.ownerId));
      await tx.delete(accounts).where(eq(accounts.userId, found.ownerId));
      await tx.delete(users).where(eq(users.id, found.ownerId));
      return found;
    },
    { behavior: "immediate" },
  );
  for (const url of [row.logoUrl, ...row.photos]) if (url) await discardPhoto(url);
}
