import { dogIdentifier, type DogProfile } from "./dogs";

export const categories = ["strays", "vets", "petshops", "adoption"] as const;
export type Category = (typeof categories)[number];

export type Coordinates = { lat: number; lng: number };
export type Place = Coordinates & { id: number; name: string };

export type MapItem =
  | ({ kind: "dog" } & DogProfile)
  | (Coordinates & {
      kind: "establishment";
      id: number;
      photoUrl: string | null;
      name: string;
      address: string;
      phone: string | null;
    });

export const itemTitle = (item: MapItem) => (item.kind === "dog" ? dogIdentifier(item) : item.name);

export const georgiaBounds = { south: 41.0, west: 39.9, north: 43.65, east: 46.8 };

export const isInGeorgia = ({ lat, lng }: Coordinates) =>
  lat >= georgiaBounds.south &&
  lat <= georgiaBounds.north &&
  lng >= georgiaBounds.west &&
  lng <= georgiaBounds.east;

/** About 100 metres: street level, not a specific home. */
export const roundToStreet = ({ lat, lng }: Coordinates): Coordinates => ({
  lat: Math.round(lat * 1000) / 1000,
  lng: Math.round(lng * 1000) / 1000,
});
