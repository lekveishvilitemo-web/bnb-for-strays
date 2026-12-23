"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MAX_PASSWORD, MIN_PASSWORD } from "@/lib/organizations";
import { Field, FormEnd, inputClass, SavedNotice } from "../forms/fields";
import { sendForm, useSendForm } from "../forms/send-form";

/** A full page load, so nothing from the previous session stays on screen. */
function useOpenPage() {
  const locale = useLocale();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  return (path: string) => window.location.assign(`/${locale}${path}`);
}

export function SignInForm({ mode }: { mode: "login" | "register" }) {
  const t = useTranslations("Account");
  const openPage = useOpenPage();
  const { sending, error, result, send } = useSendForm<{ role: "organization" | "admin" }>(`/api/account/${mode}`);

  const next = result && (result.role === "admin" ? "/admin" : "/account");
  useEffect(() => {
    if (next) openPage(next);
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void send(() => form);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-6">
      {mode === "register" && (
        <Field id="name" label={t("organizationName")}>
          <input id="name" name="name" maxLength={120} autoComplete="organization" className={inputClass} />
        </Field>
      )}
      <Field id="email" label={t("email")} hint={mode === "register" ? t("emailHint") : undefined}>
        <input
          id="email"
          name="email"
          type="email"
          maxLength={200}
          autoComplete="username"
          aria-describedby={mode === "register" ? "email-hint" : undefined}
          className={inputClass}
        />
      </Field>
      <Field id="password" label={t("password")} hint={mode === "register" ? t("passwordHint", { min: MIN_PASSWORD }) : undefined}>
        <input
          id="password"
          name="password"
          type="password"
          maxLength={MAX_PASSWORD}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          aria-describedby={mode === "register" ? "password-hint" : undefined}
          className={inputClass}
        />
      </Field>
      <FormEnd error={error} sending={sending || Boolean(result)} label={t(mode)} />
    </form>
  );
}

export function PasswordForm() {
  const t = useTranslations("Account");
  const form = useRef<HTMLFormElement>(null);
  const { sending, error, result, send } = useSendForm<{ ok: true }>("/api/account/password");

  useEffect(() => {
    if (result) form.current?.reset();
  }, [result]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void send(() => data);
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-md space-y-6">
      <Field id="currentPassword" label={t("currentPassword")}>
        <input id="currentPassword" name="currentPassword" type="password" maxLength={MAX_PASSWORD} autoComplete="current-password" className={inputClass} />
      </Field>
      <Field id="newPassword" label={t("newPassword")} hint={t("passwordHint", { min: MIN_PASSWORD })}>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          maxLength={MAX_PASSWORD}
          autoComplete="new-password"
          aria-describedby="newPassword-hint"
          className={inputClass}
        />
      </Field>
      {result && !sending && !error && <SavedNotice>{t("passwordChanged")}</SavedNotice>}
      <FormEnd error={error} sending={sending} label={t("changePassword")} />
    </form>
  );
}

export function LogoutButton() {
  const t = useTranslations("Account");
  const openPage = useOpenPage();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        sendForm("/api/account/logout", new FormData()).then(
          () => openPage("/account/login"),
          () => setBusy(false),
        );
      }}
      className="rounded-full border border-line bg-paper px-5 py-2 font-medium hover:bg-sand disabled:opacity-60"
    >
      {t("logout")}
    </button>
  );
}
