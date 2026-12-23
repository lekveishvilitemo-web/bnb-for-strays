"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { FormError } from "@/lib/forms";
import type { Category, Coordinates, Place } from "@/lib/map";
import { PlaceSearch } from "../map/place-search";
import { failureCode, shrinkPhoto } from "./send-form";

const LocationMap = dynamic(() => import("../map/location-map"), {
  ssr: false,
  loading: () => <div className="h-80 rounded-3xl bg-sand" />,
});

export const inputClass = "mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3";
export const primaryLink = "rounded-full bg-forest px-6 py-3 font-medium text-white hover:bg-forest-dark";

export function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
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

export type ChosenPhoto = { blob: Blob; url: string };

export function PhotoField({
  label,
  hint,
  photo,
  current,
  removable = false,
  onChange,
  onError,
}: {
  label: string;
  hint: string;
  photo: ChosenPhoto | null;
  /** The saved photo, when editing. */
  current?: string | null;
  removable?: boolean;
  onChange: (photo: ChosenPhoto | null) => void;
  onError: (error: FormError | null) => void;
}) {
  const t = useTranslations("Form");

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.url);
  }, [photo]);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return onChange(null);
    try {
      const blob = await shrinkPhoto(file);
      onChange({ blob, url: URL.createObjectURL(blob) });
      onError(null);
    } catch (failure) {
      onChange(null);
      onError(failureCode(failure));
    }
  }

  return (
    <Field id="photo" label={label} hint={hint}>
      {current && !photo && (
        <div className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current} alt={t("currentPhoto")} className="max-h-48 rounded-2xl" />
          {removable && (
            <label className="mt-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="removePhoto" value="yes" className="size-4" />
              {t("removePhoto")}
            </label>
          )}
        </div>
      )}
      <input
        id="photo"
        name="photo"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={choose}
        aria-describedby="photo-hint"
        className={`${inputClass} file:mr-4 file:rounded-full file:border-0 file:bg-sand file:px-4 file:py-2 file:font-medium`}
      />
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photo.url} alt={t("photoPreview")} className="mt-3 max-h-64 rounded-2xl" />
      )}
    </Field>
  );
}

export function LocationField({
  label,
  hint,
  category,
  value,
  onChange,
  children,
}: {
  label: string;
  hint: string;
  category: Category;
  value: Coordinates | null;
  onChange: (value: Coordinates) => void;
  children: ReactNode;
}) {
  const t = useTranslations("Form");
  const [place, setPlace] = useState<Place | null>(() => value && { ...value, id: 0, name: "" });
  return (
    <fieldset>
      <legend className="font-bold">{label}</legend>
      <p className="mt-1 mb-3 text-sm text-soft">{hint}</p>
      <div className="mb-3">
        <PlaceSearch onChoose={setPlace} />
      </div>
      <LocationMap category={category} value={value} place={place} onChange={onChange} />
      <p role="status" className="mt-1 text-sm text-soft">
        {value ? t("locationChosen") : ""}
      </p>
      <div className="mt-4">{children}</div>
    </fieldset>
  );
}

/** Puts the resized photo and the pin into the form before it is sent. */
export function attach(form: FormData, photo: ChosenPhoto | null, location: Coordinates | null) {
  if (photo) form.set("photo", photo.blob, "photo.jpg");
  else form.delete("photo");
  if (location) {
    form.set("lat", String(location.lat));
    form.set("lng", String(location.lng));
  }
  return form;
}

/** Confirms a saved edit and loads the saved version from the server. */
export function SavedNotice({ children }: { children: ReactNode }) {
  const router = useRouter();
  useEffect(() => router.refresh(), [router]);
  return (
    <p role="status" className="rounded-2xl bg-mint px-5 py-4 font-medium">
      {children}
    </p>
  );
}

/** The end of every form: the spam trap, any error, and the send button. */
export function FormEnd({ error, sending, label }: { error: FormError | null; sending: boolean; label: string }) {
  const t = useTranslations("Form");
  const message = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) message.current?.focus();
  }, [error]);
  return (
    <>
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
        {sending ? t("sending") : label}
      </button>
    </>
  );
}

export function FormSuccess({
  title,
  name,
  notes,
  another,
  children,
}: {
  title: string;
  name: string;
  notes: (string | false)[];
  another: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => panel.current?.focus(), []);
  return (
    <div ref={panel} tabIndex={-1} role="status" className="rounded-3xl bg-mint p-7 outline-none sm:p-10">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-3 text-3xl font-bold break-words">{name}</p>
      {notes.map((note) => note && <p key={note} className="mt-2">{note}</p>)}
      <div className="mt-6 flex flex-wrap gap-3">
        {children}
        {/* A full reload gives the next entry an empty form. */}
        <button
          type="button"
          onClick={() => {
            const url = new URL(window.location.href);
            url.searchParams.delete("dog");
            window.location.assign(url);
          }}
          className="rounded-full bg-paper px-6 py-3 font-medium hover:bg-sand"
        >
          {another}
        </button>
      </div>
    </div>
  );
}
