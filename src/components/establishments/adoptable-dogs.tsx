"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { AdoptableDog } from "@/lib/establishments";
import type { FormError } from "@/lib/forms";
import { failureCode, sendForm } from "../forms/send-form";

const smallButton = "rounded-full px-4 py-2 text-sm font-medium disabled:opacity-60";

function DogCard({ dog, onAdopted }: { dog: AdoptableDog; onAdopted: () => void }) {
  const t = useTranslations("Adoptable");
  const td = useTranslations("Dog");
  const tf = useTranslations("Form");
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<FormError | null>(null);

  async function confirm() {
    setSending(true);
    setError(null);
    try {
      await sendForm(`/api/adoptable-dogs/${dog.id}/adopted`, new FormData());
      onAdopted();
    } catch (failure) {
      setError(failureCode(failure));
      setSending(false);
    }
  }

  const facts = [dog.breed, dog.gender !== "unknown" && td(`genders.${dog.gender}`), dog.age].filter(Boolean);
  return (
    <li className="overflow-hidden rounded-2xl border border-line">
      {/* Uploaded photos are already resized, so no further processing is needed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dog.photoUrl} alt={td("photoOf", { id: dog.name })} loading="lazy" className="aspect-[4/3] w-full bg-sand object-cover" />
      <div className="p-4">
        <h4 className="text-lg font-bold break-words">{dog.name}</h4>
        {facts.length > 0 && <p className="mt-1 text-sm break-words text-soft">{facts.join(" · ")}</p>}
        {dog.description && <p className="mt-2 text-sm break-words whitespace-pre-line">{dog.description}</p>}
        {error && (
          <p role="alert" className="mt-3 text-sm font-medium text-clay">
            {tf(`errors.${error}`)}
          </p>
        )}
        {asking ? (
          <div role="group" aria-label={t("confirm", { name: dog.name })} className="mt-3">
            <p className="text-sm font-medium">{t("confirm", { name: dog.name })}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" autoFocus disabled={sending} onClick={() => void confirm()} className={`${smallButton} bg-forest text-white hover:bg-forest-dark`}>
                {sending ? tf("sending") : t("confirmYes")}
              </button>
              <button type="button" disabled={sending} onClick={() => setAsking(false)} className={`${smallButton} bg-sand hover:bg-line`}>
                {t("confirmNo")}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setAsking(true)} aria-label={t("markAdoptedLabel", { name: dog.name })} className={`${smallButton} mt-3 bg-sand hover:bg-line`}>
            {t("markAdopted")}
          </button>
        )}
      </div>
    </li>
  );
}

/** The dogs an adoption centre is looking for homes for. */
export function AdoptableDogs({
  centreId,
  dogs,
  onAdopted,
}: {
  centreId: number;
  dogs: AdoptableDog[];
  /** Lets the map forget the dog too, so it stays gone when the profile is reopened. */
  onAdopted?: (dogId: number) => void;
}) {
  const t = useTranslations("Adoptable");
  const [adopted, setAdopted] = useState<AdoptableDog[]>([]);
  const available = dogs.filter((dog) => !adopted.some(({ id }) => id === dog.id));
  const latest = adopted.at(-1);

  return (
    <section className="mt-8 border-t border-line pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold">{t("title")}</h3>
        <Link
          href={{ pathname: "/contribute", query: { centre: centreId } }}
          className="font-medium text-forest underline underline-offset-4"
        >
          {t("add")}
        </Link>
      </div>
      <p role="status" className={latest ? "mt-3 rounded-2xl bg-mint px-4 py-3" : "sr-only"}>
        {latest && t("adoptedMessage", { name: latest.name })}
      </p>
      {available.length === 0 ? (
        <p className="mt-3 text-soft">{t("empty")}</p>
      ) : (
        <>
          <p className="mt-2 text-soft">{t("contact")}</p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {available.map((dog) => (
              <DogCard
                key={dog.id}
                dog={dog}
                onAdopted={() => {
                  setAdopted((list) => [...list, dog]);
                  onAdopted?.(dog.id);
                }}
              />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
