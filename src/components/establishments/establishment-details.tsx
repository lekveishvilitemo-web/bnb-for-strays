import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { typeCategory, type EstablishmentProfile } from "@/lib/establishments";
import { CategoryIcon } from "../map/category-style";
import { AdoptableDogs } from "./adoptable-dogs";

const linkClass = "text-forest underline underline-offset-4";

/** Full profile of a clinic, shop or adoption centre, used in the map modal and on its own page. */
export function EstablishmentDetails({
  place,
  heading: Heading,
  onDogAdopted,
}: {
  place: EstablishmentProfile;
  heading: "h1" | "h2";
  onDogAdopted?: (dogId: number) => void;
}) {
  const t = useTranslations("Place");
  const tm = useTranslations("Map");

  const details: { label: string; value: ReactNode }[] = [
    { label: t("description"), value: place.description },
    { label: t("address"), value: place.address },
    {
      label: t("phone"),
      value: place.phone && (
        <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
          {place.phone}
        </a>
      ),
    },
    {
      label: t("website"),
      value: place.website && (
        <a href={place.website} target="_blank" rel="noopener noreferrer nofollow ugc" className={`${linkClass} break-all`}>
          {place.website.replace(/^https?:\/\/(www\.)?|\/$/g, "")}
        </a>
      ),
    },
  ];

  return (
    <>
      <div className="grid items-start gap-6 md:grid-cols-2">
        {place.photoUrl ? (
          // Uploaded photos are already resized, so no further processing is needed.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={place.photoUrl}
            alt={tm("photoOf", { name: place.name })}
            className="max-h-[45dvh] w-full rounded-2xl bg-sand object-contain md:max-h-[60dvh]"
          />
        ) : (
          <div className="grid h-40 place-items-center rounded-2xl bg-sand md:h-64">
            <span className="scale-[2.5]">
              <CategoryIcon category={typeCategory[place.type]} />
            </span>
          </div>
        )}
        <div className="min-w-0">
          <p className="pr-10 text-sm text-soft">{t(`type.${place.type}`)}</p>
          <Heading className="pr-10 text-3xl font-bold break-words">{place.name}</Heading>
          <dl className="mt-5 space-y-3">
            {details.map(({ label, value }) => (
              <div key={label}>
                <dt className="text-sm text-soft">{label}</dt>
                <dd className={`break-words whitespace-pre-line ${value ? "" : "text-soft"}`}>{value || t("notProvided")}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {place.type === "adoption" && <AdoptableDogs centreId={place.id} dogs={place.dogs} onAdopted={onDogAdopted} />}
    </>
  );
}
