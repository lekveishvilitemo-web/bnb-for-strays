"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  dogIdentifier,
  genders,
  parseIdentifier,
  statuses,
  type DogProfile,
  type ReportError,
  type ReportResult,
} from "@/lib/dogs";
import { isInGeorgia, type Coordinates, type Place } from "@/lib/map";
import { PlaceSearch } from "../map/place-search";
import { ReportFailed, shrinkPhoto, submitReport } from "./submit-report";

const LocationMap = dynamic(() => import("../map/location-map"), {
  ssr: false,
  loading: () => <div className="h-80 rounded-3xl bg-sand" />,
});

const inputClass = "mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3";

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-soft">
          {hint}
        </p>
      )}
      {children}
    </div>
  );
}

export function ReportForm({ initialIdentifier }: { initialIdentifier: string }) {
  const t = useTranslations("Report");
  const td = useTranslations("Dog");
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [known, setKnown] = useState<DogProfile | null>(null);
  const [status, setStatus] = useState<string>("active");
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<ReportError | null>(null);
  const [result, setResult] = useState<ReportResult | null>(null);
  const checked = useRef<{ text: string; dog: DogProfile | null }>({ text: "", dog: null });
  const message = useRef<HTMLDivElement>(null);

  const lookUp = useCallback(async (text: string): Promise<DogProfile | null> => {
    const value = text.trim();
    if (checked.current.text === value) return checked.current.dog;
    let dog: DogProfile | null = null;
    if (value) {
      const parsed = parseIdentifier(value);
      if (!parsed) throw new ReportFailed("invalidIdentifier");
      const response = await fetch(`/api/dogs/${parsed.value}`);
      if (response.ok) dog = await response.json();
      else if (response.status !== 404) throw new ReportFailed("server");
      else if (parsed.type === "internal") throw new ReportFailed("unknownId");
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
        setError(failure instanceof ReportFailed ? failure.code : "server");
        return undefined;
      }
    },
    [lookUp],
  );

  useEffect(() => {
    // Opening the form from a dog's profile looks that dog up straight away.
    if (!initialIdentifier) return;
    const timer = setTimeout(() => void applyLookup(initialIdentifier), 0);
    return () => clearTimeout(timer);
  }, [initialIdentifier, applyLookup]);

  useEffect(() => {
    if (error || result) message.current?.focus();
  }, [error, result]);

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return setPhoto(null);
    try {
      const blob = await shrinkPhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
      setError(null);
    } catch {
      setPhoto(null);
      setError("photoInvalid");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setSending(true);
    try {
      const dog = identifier.trim() === checked.current.text ? known : await applyLookup(identifier);
      if (dog === undefined) return;
      const leavesMap = dog && status !== "active";
      if (!dog && !photo) throw new ReportFailed("photoRequired");
      if (!location && !leavesMap) throw new ReportFailed("locationRequired");
      if (location && !isInGeorgia(location)) throw new ReportFailed("locationOutside");

      if (photo) form.set("photo", photo.blob, "photo.jpg");
      else form.delete("photo");
      if (location) {
        form.set("lat", String(location.lat));
        form.set("lng", String(location.lng));
      }
      setResult(await submitReport(form));
    } catch (failure) {
      setError(failure instanceof ReportFailed ? failure.code : "server");
    } finally {
      setSending(false);
    }
  }

  if (result) {
    const id = dogIdentifier(result.dog);
    return (
      <div ref={message} tabIndex={-1} role="status" className="rounded-3xl bg-mint p-7 outline-none sm:p-10">
        <h2 className="text-2xl font-bold">{t(`success.${result.outcome}`)}</h2>
        <p className="mt-3 text-3xl font-bold">{id}</p>
        {result.outcome === "created" && !result.dog.tagNumber && <p className="mt-2">{t("success.keepId")}</p>}
        {result.dog.status !== "active" && <p className="mt-2">{t("success.offMap")}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/dogs/${id}`} className="rounded-full bg-forest px-6 py-3 font-medium text-white hover:bg-forest-dark">
            {t("success.view")}
          </Link>
          {/* A full reload gives the next report an empty form. */}
          <button
            type="button"
            onClick={() => window.location.assign(window.location.pathname)}
            className="rounded-full bg-paper px-6 py-3 font-medium hover:bg-sand"
          >
            {t("success.another")}
          </button>
        </div>
      </div>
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

      <Field id="photo" label={known ? t("photoOptional") : t("photo")} hint={t("photoHint")}>
        <input
          id="photo"
          name="photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={choosePhoto}
          aria-describedby="photo-hint"
          className={`${inputClass} file:mr-4 file:rounded-full file:border-0 file:bg-sand file:px-4 file:py-2 file:font-medium`}
        />
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt={t("photoPreview")} className="mt-3 max-h-64 rounded-2xl" />
        )}
      </Field>

      <fieldset>
        <legend className="font-bold">{t("location")}</legend>
        <p className="mt-1 mb-3 text-sm text-soft">{t("locationHint")}</p>
        <div className="mb-3">
          <PlaceSearch onChoose={setPlace} />
        </div>
        <LocationMap value={location} place={place} onChange={setLocation} />
        <p role="status" className="mt-1 text-sm text-soft">
          {location ? t("locationChosen") : ""}
        </p>
        <div className="mt-4">
          <Field id="areaName" label={t("area")} hint={t("areaHint")}>
            <input id="areaName" name="areaName" maxLength={120} aria-describedby="areaName-hint" className={inputClass} />
          </Field>
        </div>
      </fieldset>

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

      <div aria-hidden="true" className="absolute -left-[9999px]">
        <input name="homepage" tabIndex={-1} autoComplete="off" />
      </div>

      {error && (
        <div ref={message} tabIndex={-1} role="alert" className="rounded-2xl border border-clay bg-paper px-5 py-4 font-medium text-clay">
          {t(`errors.${error}`)}
        </div>
      )}

      <button
        type="submit"
        disabled={sending}
        className="rounded-full bg-forest px-8 py-3.5 font-medium text-white hover:bg-forest-dark disabled:opacity-60"
      >
        {sending ? t("sending") : known ? t("submitUpdate") : t("submitNew")}
      </button>
    </form>
  );
}
