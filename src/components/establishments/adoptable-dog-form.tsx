"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { genders } from "@/lib/dogs";
import type { AdoptableDog } from "@/lib/establishments";
import { attach, Field, FormEnd, FormSuccess, inputClass, PhotoField, primaryLink, SavedNotice, type ChosenPhoto } from "../forms/fields";
import { FormFailed, useSendForm } from "../forms/send-form";

export function AdoptableDogForm({
  centreId,
  dog,
}: {
  centreId: number;
  /** Given when an admin edits an existing dog. */
  dog?: AdoptableDog & { status: "available" | "adopted" };
}) {
  const ta = useTranslations("Admin");
  const t = useTranslations("Adoptable");
  const td = useTranslations("Dog");
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const { sending, error, setError, result, send } = useSendForm<AdoptableDog>(
    dog ? `/api/admin/adoptable-dogs/${dog.id}/edit` : "/api/adoptable-dogs",
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(() => {
      if (!String(form.get("name") ?? "").trim()) throw new FormFailed("nameRequired");
      if (!photo && !dog) throw new FormFailed("photoRequired");
      form.set("establishmentId", String(centreId));
      return attach(form, photo, null);
    });
  }

  if (result && !dog) {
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
        <input id="name" name="name" defaultValue={dog?.name} maxLength={80} autoComplete="off" aria-describedby="name-hint" className={inputClass} />
      </Field>
      <PhotoField label={dog ? ta("replacePhoto") : t("photo")} hint={t("photoHint")} photo={photo} current={dog?.photoUrl} onChange={setPhoto} onError={setError} />
      <div className="grid gap-8 sm:grid-cols-3">
        <Field id="breed" label={td("breed")}>
          <input id="breed" name="breed" defaultValue={dog?.breed ?? ""} maxLength={80} className={inputClass} />
        </Field>
        <Field id="gender" label={td("gender")}>
          <select id="gender" name="gender" defaultValue={dog?.gender ?? "unknown"} className={inputClass}>
            {genders.map((value) => (
              <option key={value} value={value}>
                {td(`genders.${value}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="age" label={t("age")}>
          <input id="age" name="age" defaultValue={dog?.age ?? ""} maxLength={60} className={inputClass} />
        </Field>
      </div>
      <Field id="description" label={t("description")} hint={t("descriptionHint")}>
        <textarea id="description" name="description" defaultValue={dog?.description ?? ""} rows={4} maxLength={600} aria-describedby="description-hint" className={inputClass} />
      </Field>
      {dog && (
        <Field id="status" label={ta("status")}>
          <select id="status" name="status" defaultValue={dog.status} className={inputClass}>
            {(["available", "adopted"] as const).map((value) => (
              <option key={value} value={value}>
                {ta(`adoptableStatus.${value}`)}
              </option>
            ))}
          </select>
        </Field>
      )}
      {result && !sending && !error && <SavedNotice>{ta("saved")}</SavedNotice>}
      <FormEnd error={error} sending={sending} label={dog ? ta("save") : t("submit")} />
    </form>
  );
}
