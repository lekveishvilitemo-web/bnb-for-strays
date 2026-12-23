"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { genders } from "@/lib/dogs";
import type { AdoptableDog } from "@/lib/establishments";
import { attach, Field, FormEnd, FormSuccess, inputClass, PhotoField, primaryLink, type ChosenPhoto } from "../forms/fields";
import { FormFailed, useSendForm } from "../forms/send-form";

export function AdoptableDogForm({ centreId }: { centreId: number }) {
  const t = useTranslations("Adoptable");
  const td = useTranslations("Dog");
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const { sending, error, setError, result, send } = useSendForm<AdoptableDog>("/api/adoptable-dogs");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(() => {
      if (!String(form.get("name") ?? "").trim()) throw new FormFailed("nameRequired");
      if (!photo) throw new FormFailed("photoRequired");
      form.set("establishmentId", String(centreId));
      return attach(form, photo, null);
    });
  }

  if (result) {
    return (
      <FormSuccess title={t("success")} name={result.name} notes={[]} another={t("another")}>
        <Link href={`/places/${centreId}`} className={primaryLink}>
          {t("viewCentre")}
        </Link>
      </FormSuccess>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-8">
      <Field id="name" label={t("name")} hint={t("nameHint")}>
        <input id="name" name="name" maxLength={80} autoComplete="off" aria-describedby="name-hint" className={inputClass} />
      </Field>
      <PhotoField label={t("photo")} hint={t("photoHint")} photo={photo} onChange={setPhoto} onError={setError} />
      <div className="grid gap-8 sm:grid-cols-3">
        <Field id="breed" label={td("breed")}>
          <input id="breed" name="breed" maxLength={80} className={inputClass} />
        </Field>
        <Field id="gender" label={td("gender")}>
          <select id="gender" name="gender" defaultValue="unknown" className={inputClass}>
            {genders.map((value) => (
              <option key={value} value={value}>
                {td(`genders.${value}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="age" label={t("age")}>
          <input id="age" name="age" maxLength={60} className={inputClass} />
        </Field>
      </div>
      <Field id="description" label={t("description")} hint={t("descriptionHint")}>
        <textarea id="description" name="description" rows={4} maxLength={600} aria-describedby="description-hint" className={inputClass} />
      </Field>
      <FormEnd error={error} sending={sending} label={t("submit")} />
    </form>
  );
}
