import { sql } from "drizzle-orm";
import { check, index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const now = sql`(unixepoch() * 1000)`;

export const dogs = sqliteTable(
  "dogs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** Physical ear tag, stored in one standard form. The database refuses duplicates. */
    tagNumber: text("tag_number").unique(),
    /** Generated for untagged dogs, for example BNB-000001. */
    internalId: text("internal_id").unique(),
    photoUrl: text("photo_url").notNull(),
    breed: text("breed"),
    description: text("description"),
    gender: text("gender", { enum: ["male", "female", "unknown"] }).notNull().default("unknown"),
    temperament: text("temperament"),
    health: text("health"),
    comments: text("comments"),
    /** Rounded to street level before saving. */
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    areaName: text("area_name"),
    lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" }).notNull(),
    status: text("status", { enum: ["active", "adopted", "deceased"] }).notNull().default("active"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [
    index("dogs_status_idx").on(t.status),
    check("dogs_has_identifier", sql`${t.tagNumber} is not null or ${t.internalId} is not null`),
    check("dogs_status_valid", sql`${t.status} in ('active', 'adopted', 'deceased')`),
    check("dogs_gender_valid", sql`${t.gender} in ('male', 'female', 'unknown')`),
    check("dogs_coordinates_valid", sql`${t.lat} between -90 and 90 and ${t.lng} between -180 and 180`),
  ],
);

export const establishments = sqliteTable(
  "establishments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type", { enum: ["vet", "petshop", "adoption"] }).notNull(),
    name: text("name").notNull(),
    photoUrl: text("photo_url"),
    description: text("description"),
    address: text("address").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    phone: text("phone"),
    website: text("website"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [
    index("establishments_type_idx").on(t.type),
    check("establishments_type_valid", sql`${t.type} in ('vet', 'petshop', 'adoption')`),
    check("establishments_coordinates_valid", sql`${t.lat} between -90 and 90 and ${t.lng} between -180 and 180`),
  ],
);

/** Dogs an adoption centre is looking for homes for. Separate from the street dogs on the map. */
export const adoptableDogs = sqliteTable(
  "adoptable_dogs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    establishmentId: integer("establishment_id")
      .notNull()
      .references(() => establishments.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    photoUrl: text("photo_url").notNull(),
    breed: text("breed"),
    gender: text("gender", { enum: ["male", "female", "unknown"] }).notNull().default("unknown"),
    age: text("age"),
    description: text("description"),
    status: text("status", { enum: ["available", "adopted"] }).notNull().default("available"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [
    index("adoptable_dogs_establishment_idx").on(t.establishmentId),
    check("adoptable_dogs_status_valid", sql`${t.status} in ('available', 'adopted')`),
    check("adoptable_dogs_gender_valid", sql`${t.gender} in ('male', 'female', 'unknown')`),
  ],
);

/** What each visitor sent, and the profile before it changed, so an admin can undo it. */
export const submissions = sqliteTable(
  "submissions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", {
      enum: [
        "dog_created",
        "dog_updated",
        "establishment_created",
        "adoptable_dog_created",
        "adoptable_dog_adopted",
      ],
    }).notNull(),
    dogId: integer("dog_id").references(() => dogs.id, { onDelete: "cascade" }),
    establishmentId: integer("establishment_id").references(() => establishments.id, { onDelete: "cascade" }),
    adoptableDogId: integer("adoptable_dog_id").references(() => adoptableDogs.id, { onDelete: "cascade" }),
    data: text("data", { mode: "json" }).notNull(),
    previous: text("previous", { mode: "json" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(now),
  },
  (t) => [index("submissions_dog_idx").on(t.dogId), index("submissions_created_idx").on(t.createdAt)],
);

/** Running numbers for generated IDs. A number is never used twice, even after a deletion. */
export const counters = sqliteTable("counters", {
  name: text("name").primaryKey(),
  value: integer("value").notNull(),
});

/** Saved place searches, so the free search service is asked once per query. */
export const placeSearches = sqliteTable("place_searches", {
  key: text("key").primaryKey(),
  results: text("results", { mode: "json" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

/** Counters live here because Vercel servers do not share memory. */
export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetsAt: integer("resets_at").notNull(),
});
