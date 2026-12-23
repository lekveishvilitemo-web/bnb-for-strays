"use client";

import { useState, type FormEvent, type HTMLInputTypeAttribute } from "react";
import { useTranslations } from "next-intl";
import { formatIban, type ManagedOrganization } from "@/lib/organizations";
import { attach, Field, FormEnd, inputClass, PhotoField, SavedNotice, type ChosenPhoto } from "../forms/fields";
import { useSendForm } from "../forms/send-form";

/** Used by organizations for their own profile, and by admins to correct one. */
export function OrganizationForm({
  organization,
  suggestedName = "",
  byAdmin = false,
}: {
  organization: ManagedOrganization | null;
  suggestedName?: string;
  byAdmin?: boolean;
}) {
  const t = useTranslations("Organization");
  const [photo, setPhoto] = useState<ChosenPhoto | null>(null);
  const { sending, error, setError, result, send } = useSendForm<ManagedOrganization>(
    organization ? `/api/organizations/${organization.id}` : "/api/organizations",
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(() => attach(form, photo, null));
  }

  // An organization keeps editing its newest version, including changes still waiting for approval.
  const current = organization && !byAdmin && organization.pending ? { ...organization, ...organization.pending } : organization;

  const input = (
    name: string,
    label: string,
    value: string | null | undefined,
    { hint, max = 300, type = "text", rows }: { hint?: string; max?: number; type?: HTMLInputTypeAttribute; rows?: number } = {},
  ) => {
    const shared = {
      id: name,
      name,
      maxLength: max,
      defaultValue: value ?? "",
      "aria-describedby": hint ? `${name}-hint` : undefined,
      className: inputClass,
    };
    return (
      <Field id={name} label={label} hint={hint}>
        {rows ? <textarea rows={rows} {...shared} /> : <input type={type} autoComplete="off" {...shared} />}
      </Field>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-2xl space-y-8">
      {input("name", t("name"), current?.name ?? suggestedName, { max: 120 })}
      <PhotoField
        label={t("logo")}
        hint={t("logoHint")}
        photo={photo}
        current={current?.logoUrl}
        removable
        onChange={setPhoto}
        onError={setError}
      />
      {input("shortDescription", t("shortDescription"), current?.shortDescription, { hint: t("shortDescriptionHint"), max: 200 })}
      {input("description", t("description"), current?.description, { hint: t("descriptionHint"), max: 3000, rows: 7 })}

      <fieldset className="space-y-6">
        <legend className="text-xl font-bold">{t("contactTitle")}</legend>
        <p className="text-sm text-soft">{t("contactHint")}</p>
        <div className="grid gap-6 sm:grid-cols-2">
          {input("email", t("email"), current?.email, { max: 200, type: "email" })}
          {input("phone", t("phone"), current?.phone, { max: 30, type: "tel" })}
        </div>
        {input("address", t("address"), current?.address, { max: 200 })}
        <div className="grid gap-6 sm:grid-cols-2">
          {input("website", t("website"), current?.website)}
          {input("facebook", "Facebook", current?.facebook)}
          {input("instagram", "Instagram", current?.instagram)}
          {input("otherLink", t("otherLink"), current?.otherLink)}
        </div>
      </fieldset>

      {input("volunteering", t("volunteering"), current?.volunteering, { hint: t("volunteeringHint"), max: 1500, rows: 4 })}

      <fieldset className="space-y-6 rounded-3xl bg-sand p-5 sm:p-6">
        <legend className="float-left mb-2 w-full text-xl font-bold">{t("donateTitle")}</legend>
        <p className="clear-both text-sm">{t("donationReviewHint")}</p>
        {input("donationInfo", t("donationInfo"), current?.donation?.info, { hint: t("donationInfoHint"), max: 1500, rows: 3 })}
        <div className="grid gap-6 sm:grid-cols-2">
          {input("bankName", t("bankName"), current?.donation?.bankName, { max: 120 })}
          {input("accountHolder", t("accountHolder"), current?.donation?.accountHolder, { max: 120 })}
        </div>
        {input("iban", t("iban"), current?.donation?.iban && formatIban(current.donation.iban), { max: 50 })}
        {input("donationInstructions", t("donationInstructions"), current?.donation?.instructions, {
          hint: t("donationInstructionsHint"),
          max: 600,
          rows: 3,
        })}
      </fieldset>

      {result && !sending && !error && (
        <SavedNotice>
          {byAdmin ? t("saved") : result.status !== "approved" ? t("savedPending") : result.pending ? t("savedReview") : t("saved")}
        </SavedNotice>
      )}
      <FormEnd error={error} sending={sending} label={organization || byAdmin ? t("save") : t("sendForApproval")} />
    </form>
  );
}
