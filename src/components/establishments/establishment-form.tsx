"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isPhone, parseWebsite, typeCategory, type EstablishmentProfile, type EstablishmentType } from "@/lib/establishments";
import { isInGeorgia, type Coordinates } from "@/lib/map";
import {
  attach,
  Field,
  FormEnd,
  FormSuccess,
  inputClass,
  LocationField,
  PhotoField,
  primaryLink,
  SavedNotice,
  type ChosenPhoto,
} from "../forms/fields";
import { FormFailed, useSendForm } from "../forms/send-form";

export function EstablishmentForm({
  type,
  place,
}: {
  type: EstablishmentType;
  /** Given when an admin edits an existing place. */
  place?: EstablishmentProfile;
}) {
  const ta = useTranslations("Admin");
  const t = useTranslations("Place");
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const [location, setLocation] = useState<Coordinates | null>(place ? { lat: place.lat, lng: place.lng } : null);
  const { sending, error, setError, result, send } = useSendForm<EstablishmentProfile>(
    place ? `/api/admin/places/${place.id}/edit` : "/api/establishments",
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const answer = (name: string) => String(form.get(name) ?? "").trim();
    void send(() => {
      if (!answer("name")) throw new FormFailed("nameRequired");
      if (!location) throw new FormFailed("locationRequired");
      if (!isInGeorgia(location)) throw new FormFailed("locationOutside");
      if (!answer("address")) throw new FormFailed("addressRequired");
      if (answer("phone") && !isPhone(answer("phone"))) throw new FormFailed("phoneInvalid");
      if (answer("website") && !parseWebsite(answer("website"))) throw new FormFailed("websiteInvalid");
      form.set("type", type);
      return attach(form, photo, location);
    });
  }

  if (result && !place) {
    return (
      <FormSuccess
        title={t("success")}
        name={result.name}
        notes={[result.type === "adoption" && t("successDogs")]}
        another={t("another")}
      >
        <Link href={`/places/${result.id}`} className={primaryLink}>
          {t("view")}
        </Link>
        {result.type === "adoption" && (
          <Link href={{ pathname: "/contribute", query: { centre: result.id } }} className={primaryLink}>
            {t("addDog")}
          </Link>
        )}
      </FormSuccess>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-8">
      <Field id="name" label={t(`nameLabel.${type}`)}>
        <input id="name" name="name" defaultValue={place?.name} maxLength={120} autoComplete="off" className={inputClass} />
      </Field>
      <PhotoField label={t("photo")} hint={t("photoHint")} photo={photo} current={place?.photoUrl} removable onChange={setPhoto} onError={setError} />
      <Field id="description" label={t("descriptionLabel")} hint={t(`descriptionHint.${type}`)}>
        <textarea id="description" name="description" defaultValue={place?.description ?? ""} rows={4} maxLength={1500} aria-describedby="description-hint" className={inputClass} />
      </Field>
      <LocationField label={t("location")} hint={t("locationHint")} category={typeCategory[type]} value={location} onChange={setLocation}>
        <Field id="address" label={t("addressLabel")} hint={t("addressHint")}>
          <input id="address" name="address" defaultValue={place?.address} maxLength={200} autoComplete="off" aria-describedby="address-hint" className={inputClass} />
        </Field>
      </LocationField>
      <div className="grid gap-8 sm:grid-cols-2">
        <Field id="phone" label={t("phoneLabel")}>
          <input id="phone" name="phone" type="tel" defaultValue={place?.phone ?? ""} maxLength={30} autoComplete="off" className={inputClass} />
        </Field>
        <Field id="website" label={t("websiteLabel")}>
          <input id="website" name="website" inputMode="url" defaultValue={place?.website ?? ""} maxLength={300} autoComplete="off" className={inputClass} />
        </Field>
      </div>
      {result && !sending && !error && <SavedNotice>{ta("saved")}</SavedNotice>}
      <FormEnd error={error} sending={sending} label={place ? ta("save") : t(`submit.${type}`)} />
    </form>
  );
}
