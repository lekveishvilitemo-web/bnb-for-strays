export const categories = ["strays", "vets", "petshops", "adoption"] as const;
export type Category = (typeof categories)[number];

export type Place = { id: number; name: string; lat: number; lng: number };

export type MapItem = { id: number; lat: number; lng: number; photoUrl: string | null } & (
  | {
      kind: "dog";
      identifier: string;
      breed: string | null;
      areaName: string | null;
      lastSeenAt: number;
    }
  | { kind: "establishment"; name: string; address: string; phone: string | null }
);

export const itemTitle = (item: MapItem) => (item.kind === "dog" ? item.identifier : item.name);
