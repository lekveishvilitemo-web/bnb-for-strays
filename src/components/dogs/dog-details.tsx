import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { dogIdentifier, type DogProfile } from "@/lib/dogs";

const statusColors = {
  active: "bg-mint text-forest-dark",
  adopted: "bg-[#dcebf0] text-[#1d4d5e]",
  deceased: "bg-sand text-ink",
};

/** Full dog profile, used in the map modal and on the dog's own page. */
export function DogDetails({ dog, heading: Heading }: { dog: DogProfile; heading: "h1" | "h2" }) {
  const t = useTranslations("Dog");
  const format = useFormatter();
  const identifier = dogIdentifier(dog);

  const details = [
    { label: t("breed"), value: dog.breed },
    { label: t("gender"), value: t(`genders.${dog.gender}`) },
    { label: t("description"), value: dog.description },
    { label: t("temperament"), value: dog.temperament },
    { label: t("health"), value: dog.health },
    { label: t("area"), value: dog.areaName },
    {
      label: t("lastSeen"),
      value: format.dateTime(new Date(dog.lastSeenAt), { dateStyle: "long", timeStyle: "short" }),
    },
    { label: t("comments"), value: dog.comments },
  ];

  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      {/* Uploaded photos are already resized, so no further processing is needed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={dog.photoUrl}
        alt={t("photoOf", { id: identifier })}
        className="max-h-[45dvh] w-full rounded-2xl bg-sand object-contain md:max-h-[70dvh]"
      />
      <div className="min-w-0">
        <p className="text-sm text-soft">{dog.tagNumber ? t("tagNumber") : t("internalId")}</p>
        <Heading className="text-3xl font-bold break-words">{identifier}</Heading>
        {dog.tagNumber && dog.internalId && (
          <p className="mt-1 text-sm text-soft">{t("earlierId", { id: dog.internalId })}</p>
        )}
        <p className={`mt-3 inline-block rounded-full px-3 py-1 text-sm font-medium ${statusColors[dog.status]}`}>
          {t(`statuses.${dog.status}`)}
        </p>
        <dl className="mt-5 space-y-3">
          {details.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-sm text-soft">{label}</dt>
              <dd className={`break-words whitespace-pre-line ${value ? "" : "text-soft"}`}>
                {value ?? t("notProvided")}
              </dd>
            </div>
          ))}
        </dl>
        <Link
          href={{ pathname: "/contribute", query: { dog: identifier } }}
          className="mt-6 inline-block rounded-full bg-forest px-6 py-3 font-medium text-white hover:bg-forest-dark"
        >
          {t("reportUpdate")}
        </Link>
      </div>
    </div>
  );
}
