"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { dogIdentifier, genders, parseIdentifier, statuses, type DogProfile, type ReportResult } from "@/lib/dogs";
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
  type ChosenPhoto,
} from "../forms/fields";
import { failureCode, FormFailed, useSendForm } from "../forms/send-form";

export function ReportForm({ initialIdentifier }: { initialIdentifier: string }) {
  const t = useTranslations("Report");
  const td = useTranslations("Dog");
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [known, setKnown] = useState<DogProfile | null>(null);
  const [status, setStatus] = useState<string>("active");
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const { sending, error, setError, result, send } = useSendForm<ReportResult>("/api/dogs");
  const checked = useRef<{ text: string; dog: DogProfile | null }>({ text: "", dog: null });

  const lookUp = useCallback(async (text: string): Promise<DogProfile | null> => {
    const value = text.trim();
    if (checked.current.text === value) return checked.current.dog;
    let dog: DogProfile | null = null;
    if (value) {
      const parsed = parseIdentifier(value);
      if (!parsed) throw new FormFailed("invalidIdentifier");
      const response = await fetch(`/api/dogs/${parsed.value}`);
      if (response.ok) dog = await response.json();
      else if (response.status !== 404) throw new FormFailed("server");
      else if (parsed.type === "internal") throw new FormFailed("unknownId");
    }
    checked.current = { text: value, dog };
    return dog;
  }, []);

  const applyLookup = useCallback(
    async (text: string) => {
      try {
        const dog = await lookUp(text);
        setKnown(dog);
        setStatus(dog?.status ?? "active");
        setError(null);
        return dog;
      } catch (failure) {
        checked.current = { text: "", dog: null };
        setKnown(null);
        setStatus("active");
        setError(failureCode(failure));
        return undefined;
      }
    },
    [lookUp, setError],
  );

  useEffect(() => {
    // Opening the form from a dog's profile looks that dog up straight away.
    if (!initialIdentifier) return;
    const timer = setTimeout(() => void applyLookup(initialIdentifier), 0);
    return () => clearTimeout(timer);
  }, [initialIdentifier, applyLookup]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(async () => {
      const dog = identifier.trim() === checked.current.text ? known : await applyLookup(identifier);
      if (dog === undefined) return null;
      const leavesMap = dog && status !== "active";
      if (!dog && !photo) throw new FormFailed("photoRequired");
      if (!location && !leavesMap) throw new FormFailed("locationRequired");
      if (location && !isInGeorgia(location)) throw new FormFailed("locationOutside");
      return attach(form, photo, location);
    });
  }

  if (result) {
    const id = dogIdentifier(result.dog);
    return (
      <FormSuccess
        title={t(`success.${result.outcome}`)}
        name={id}
        notes={[
          result.outcome === "created" && !result.dog.tagNumber && t("success.keepId"),
          result.dog.status !== "active" && t("success.offMap"),
        ]}
        another={t("success.another")}
      >
        <Link href={`/dogs/${id}`} className={primaryLink}>
          {t("success.view")}
        </Link>
      </FormSuccess>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-8">
      <Field id="identifier" label={t("identifier")} hint={t("identifierHint")}>
        <input
          id="identifier"
          name="identifier"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          onBlur={() => void applyLookup(identifier)}
          maxLength={60}
          autoComplete="off"
          aria-describedby="identifier-hint"
          className={inputClass}
        />
      </Field>

      {known && (
        <div role="status" className="flex items-center gap-4 rounded-3xl bg-mint p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={known.photoUrl}
            alt={td("photoOf", { id: dogIdentifier(known) })}
            className="size-20 shrink-0 rounded-2xl object-cover"
          />
          <div>
            <p className="font-bold">{t("knownTitle", { id: dogIdentifier(known) })}</p>
            <p className="mt-1 text-sm">{t("knownBody")}</p>
          </div>
        </div>
      )}

      {known && (
        <Field id="status" label={t("status")}>
          <select
            id="status"
            name="status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={inputClass}
          >
            {statuses.map((value) => (
              <option key={value} value={value}>
                {td(`statuses.${value}`)}
              </option>
            ))}
          </select>
        </Field>
      )}

      {known && !known.tagNumber && (
        <Field id="addedTag" label={t("addedTag")} hint={t("addedTagHint")}>
          <input id="addedTag" name="addedTag" maxLength={60} autoComplete="off" aria-describedby="addedTag-hint" className={inputClass} />
        </Field>
      )}

      <PhotoField
        label={known ? t("photoOptional") : t("photo")}
        hint={t("photoHint")}
        photo={photo}
        onChange={setPhoto}
        onError={setError}
      />

      <LocationField label={t("location")} hint={t("locationHint")} category="strays" value={location} onChange={setLocation}>
        <Field id="areaName" label={t("area")} hint={t("areaHint")}>
          <input id="areaName" name="areaName" maxLength={120} aria-describedby="areaName-hint" className={inputClass} />
        </Field>
      </LocationField>

      {known && <p className="rounded-2xl bg-sand px-4 py-3 text-sm">{t("blankUnchanged")}</p>}

      <div className="grid gap-8 sm:grid-cols-2">
        <Field id="breed" label={t("breed")}>
          <input id="breed" name="breed" maxLength={80} className={inputClass} />
        </Field>
        <Field id="gender" label={td("gender")}>
          <select key={known?.id ?? "new"} id="gender" name="gender" defaultValue={known ? "" : "unknown"} className={inputClass}>
            {known && <option value="">{t("unchanged")}</option>}
            {genders.map((value) => (
              <option key={value} value={value}>
                {td(`genders.${value}`)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="description" label={td("description")} hint={t("descriptionHint")}>
        <textarea id="description" name="description" rows={3} maxLength={600} aria-describedby="description-hint" className={inputClass} />
      </Field>
      <Field id="temperament" label={td("temperament")} hint={t("temperamentHint")}>
        <input id="temperament" name="temperament" maxLength={200} aria-describedby="temperament-hint" className={inputClass} />
      </Field>
      <Field id="health" label={td("health")} hint={t("healthHint")}>
        <textarea id="health" name="health" rows={3} maxLength={600} aria-describedby="health-hint" className={inputClass} />
      </Field>
      <Field id="comments" label={td("comments")} hint={t("commentsHint")}>
        <textarea id="comments" name="comments" rows={3} maxLength={600} aria-describedby="comments-hint" className={inputClass} />
      </Field>

      <FormEnd error={error} sending={sending} label={known ? t("submitUpdate") : t("submitNew")} />
    </form>
  );
}
