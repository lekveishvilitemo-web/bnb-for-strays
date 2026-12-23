"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { categories, itemTitle, type Category, type MapItem, type Place } from "@/lib/map";
import { DogDetails } from "../dogs/dog-details";
import { EstablishmentDetails } from "../establishments/establishment-details";
import { Modal } from "../modal";
import { CategoryIcon } from "./category-style";
import { PlaceSearch } from "./place-search";
import { PreviewCard } from "./preview-card";

const LeafletMap = dynamic(() => import("./leaflet-map"), { ssr: false });
const NO_ITEMS: MapItem[] = [];
const formType = { strays: "dog", vets: "vet", petshops: "petshop", adoption: "adoption" } as const;

const withoutDog = (item: MapItem, dogId: number): MapItem =>
  item.kind === "establishment" ? { ...item, dogs: item.dogs.filter((dog) => dog.id !== dogId) } : item;

type Loaded = { key: string; items: MapItem[] | null };

export function MapExplorer() {
  const t = useTranslations("Map");
  const [category, setCategory] = useState<Category>("strays");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [selected, setSelected] = useState<MapItem | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);

  const key = `${category}:${attempt}`;
  const current = loaded?.key === key ? loaded : null;
  const items = current?.items ?? NO_ITEMS;

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/map?category=${category}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<MapItem[]>;
      })
      .then((result) => setLoaded({ key, items: result }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ key, items: null });
      });
    return () => controller.abort();
  }, [category, key]);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
        <div role="group" aria-label={t("categoriesLabel")} className="flex flex-wrap gap-2">
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === category}
              onClick={() => {
                setCategory(name);
                setSelected(null);
              }}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 font-medium transition-colors ${
                name === category
                  ? "border-forest bg-mint text-forest-dark"
                  : "border-line bg-paper text-soft hover:bg-sand"
              }`}
            >
              <CategoryIcon category={name} />
              {t(`category.${name}`)}
            </button>
          ))}
        </div>
        <PlaceSearch onChoose={setPlace} />
      </div>

      <div className="relative isolate h-[68dvh] min-h-96 overflow-hidden rounded-3xl border border-line bg-sand">
        <LeafletMap category={category} items={items} place={place} onSelect={setSelected} />

        <div role="status" className="pointer-events-none absolute inset-x-14 top-3 z-10 text-center">
          {!current && (
            <span className="inline-block rounded-full bg-paper px-4 py-2 text-sm shadow">{t("loading")}</span>
          )}
          {current?.items === null && (
            <span className="pointer-events-auto inline-block rounded-2xl bg-paper px-4 py-2 text-sm shadow">
              {t("loadError")}{" "}
              <button
                type="button"
                onClick={() => setAttempt(attempt + 1)}
                className="font-medium text-forest underline underline-offset-4"
              >
                {t("retry")}
              </button>
            </span>
          )}
          {current?.items?.length === 0 && (
            <span className="pointer-events-auto inline-block rounded-2xl bg-paper px-4 py-2 text-sm shadow">
              {t(`empty.${category}`)}{" "}
              <Link href={{ pathname: "/contribute", query: { type: formType[category] } }} className="font-medium text-forest underline underline-offset-4">
                {t("emptyLink")}
              </Link>
            </span>
          )}
        </div>

        {selected && (
          <PreviewCard
            item={selected}
            category={category}
            onClose={() => setSelected(null)}
            onOpen={() => setProfileOpen(true)}
          />
        )}
      </div>

      {profileOpen && selected && (
        <Modal label={itemTitle(selected)} onClose={() => setProfileOpen(false)}>
          {selected.kind === "dog" ? (
            <DogDetails dog={selected} heading="h2" />
          ) : (
            <EstablishmentDetails
              place={selected}
              heading="h2"
              onDogAdopted={(dogId) => {
                setSelected((item) => item && withoutDog(item, dogId));
                setLoaded((data) => data && { ...data, items: data.items?.map((item) => withoutDog(item, dogId)) ?? null });
              }}
            />
          )}
        </Modal>
      )}
    </div>
  );
}
