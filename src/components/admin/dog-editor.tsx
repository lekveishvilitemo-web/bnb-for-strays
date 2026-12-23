"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { genders, statuses, type DogProfile } from "@/lib/dogs";
import type { Coordinates } from "@/lib/map";
import { attach, Field, FormEnd, inputClass, LocationField, PhotoField, SavedNotice, type ChosenPhoto } from "../forms/fields";
import { useSendForm } from "../forms/send-form";

export function DogEditor({ dog }: { dog: DogProfile }) {
  const t = useTranslations("Admin");
  const td = useTranslations("Dog");
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const [location, setLocation] = useState<Coordinates>({ lat: dog.lat, lng: dog.lng });
  const { sending, error, setError, result, send } = useSendForm<{ ok: true }>(`/api/admin/dogs/${dog.id}/edit`);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(() => attach(form, photo, location));
  }

  const long = (name: "description" | "health" | "comments") => (
    <Field id={name} label={td(name)}>
      <textarea id={name} name={name} rows={3} maxLength={600} defaultValue={dog[name] ?? ""} className={inputClass} />
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-8">
      <Field id="tagNumber" label={td("tagNumber")} hint={t("tagHint")}>
        <input id="tagNumber" name="tagNumber" maxLength={60} defaultValue={dog.tagNumber ?? ""} aria-describedby="tagNumber-hint" className={inputClass} />
      </Field>
      <div className="grid gap-8 sm:grid-cols-3">
        <Field id="status" label={t("status")}>
          <select id="status" name="status" defaultValue={dog.status} className={inputClass}>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {td(`statuses.${value}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="gender" label={td("gender")}>
          <select id="gender" name="gender" defaultValue={dog.gender} className={inputClass}>
            {genders.map((value) => (
              <option key={value} value={value}>
                {td(`genders.${value}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="breed" label={td("breed")}>
          <input id="breed" name="breed" maxLength={80} defaultValue={dog.breed ?? ""} className={inputClass} />
        </Field>
      </div>
      <PhotoField label={t("replacePhoto")} hint={t("replacePhotoHint")} photo={photo} current={dog.photoUrl} onChange={setPhoto} onError={setError} />
      {long("description")}
      <Field id="temperament" label={td("temperament")}>
        <input id="temperament" name="temperament" maxLength={200} defaultValue={dog.temperament ?? ""} className={inputClass} />
      </Field>
      {long("health")}
      {long("comments")}
      <LocationField label={t("location")} hint={t("locationHint")} category="strays" value={location} onChange={setLocation}>
        <Field id="areaName" label={td("area")}>
          <input id="areaName" name="areaName" maxLength={120} defaultValue={dog.areaName ?? ""} className={inputClass} />
        </Field>
      </LocationField>
      {result && !sending && !error && <SavedNotice>{t("saved")}</SavedNotice>}
      <FormEnd error={error} sending={sending} label={t("save")} />
    </form>
  );
}
