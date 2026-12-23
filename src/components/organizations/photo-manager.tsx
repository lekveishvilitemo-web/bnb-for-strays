"use client";

import { useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { FormError } from "@/lib/forms";
import { MAX_ORGANIZATION_PHOTOS } from "@/lib/organizations";
import { Field, inputClass } from "../forms/fields";
import { failureCode, sendForm, shrinkPhoto } from "../forms/send-form";

/** Adds and removes an organization's extra photos one at a time. */
export function PhotoManager({ organizationId, photos }: { organizationId: number; photos: string[] }) {
  const t = useTranslations("Organization");
  const tf = useTranslations("Form");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FormError | null>(null);

  async function run(prepare: () => Promise<FormData>) {
    setBusy(true);
    setError(null);
    try {
      await sendForm(`/api/organizations/${organizationId}/photos`, await prepare());
      router.refresh();
    } catch (failure) {
      setError(failureCode(failure));
    } finally {
      setBusy(false);
    }
  }

  function add(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    void run(async () => {
      const form = new FormData();
      form.set("photo", await shrinkPhoto(file), "photo.jpg");
      return form;
    }).finally(() => {
      input.value = "";
    });
  }

  return (
    <section className="max-w-2xl">
      <h2 className="text-2xl font-bold">{t("photosTitle")}</h2>
      {photos.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((url, index) => (
            <li key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={t("photoNumber", { number: index + 1 })} className="aspect-[4/3] w-full rounded-2xl bg-sand object-cover" />
              <button
                type="button"
                disabled={busy}
                aria-label={t("removePhotoNumber", { number: index + 1 })}
                onClick={() =>
                  void run(async () => {
                    const form = new FormData();
                    form.set("remove", url);
                    return form;
                  })
                }
                className="mt-1 text-sm font-medium text-clay underline underline-offset-4 disabled:opacity-60"
              >
                {t("removePhoto")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        {photos.length < MAX_ORGANIZATION_PHOTOS && (
          <Field id="gallery" label={t("addPhoto")} hint={t("photosHint", { max: MAX_ORGANIZATION_PHOTOS })}>
            <input
              id="gallery"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={add}
              aria-describedby="gallery-hint"
              className={`${inputClass} file:mr-4 file:rounded-full file:border-0 file:bg-sand file:px-4 file:py-2 file:font-medium`}
            />
          </Field>
        )}
        <p role="status" className="mt-2 text-sm text-soft">
          {busy ? tf("sending") : ""}
        </p>
        {error && (
          <p role="alert" className="mt-2 font-medium text-clay">
            {tf(`errors.${error}`)}
          </p>
        )}
      </div>
    </section>
  );
}
