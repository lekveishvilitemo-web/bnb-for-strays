"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import type { FormError } from "@/lib/forms";
import { inputClass } from "../forms/fields";
import { failureCode, sendForm } from "../forms/send-form";

const tones = {
  primary: "bg-forest text-white hover:bg-forest-dark",
  plain: "bg-sand hover:bg-line",
  danger: "border border-clay text-clay hover:bg-sand",
};
const buttonClass = "rounded-full px-4 py-2 text-sm font-medium disabled:opacity-60";

/** One admin action. Asks first when `question` is given, and can collect a note. */
export function ActionButton({
  url,
  label,
  tone = "plain",
  fields = {},
  question,
  noteLabel,
  goTo,
}: {
  url: string;
  label: string;
  tone?: keyof typeof tones;
  fields?: Record<string, string>;
  question?: string;
  noteLabel?: string;
  /** Where to go afterwards. Without it, the current page is refreshed. */
  goTo?: string;
}) {
  const t = useTranslations("Admin");
  const tf = useTranslations("Form");
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState<FormError | null>(null);
  const [password, setPassword] = useState("");

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      for (const [name, value] of Object.entries(fields)) form.set(name, value);
      if (noteLabel) form.set("note", note);
      const result = await sendForm<{ password?: string }>(url, form);
      setAsking(false);
      if (result.password) setPassword(result.password);
      if (goTo) router.push(goTo);
      router.refresh();
    } catch (failure) {
      setError(failureCode(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {asking ? (
        <div role="group" aria-label={question} className="max-w-md rounded-2xl border border-line bg-paper p-4">
          <p className="font-medium">{question}</p>
          {noteLabel && (
            <label className="mt-3 block text-sm">
              {noteLabel}
              <textarea rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} className={inputClass} />
            </label>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" autoFocus={!noteLabel} disabled={busy} onClick={() => void run()} className={`${buttonClass} ${tones[tone]}`}>
              {busy ? tf("sending") : t("confirm")}
            </button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className={`${buttonClass} ${tones.plain}`}>
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => (question ? setAsking(true) : void run())}
          className={`${buttonClass} ${tones[tone]}`}
        >
          {busy ? tf("sending") : label}
        </button>
      )}
      {password && (
        <div role="status" className="mt-3 max-w-md rounded-2xl bg-mint p-4">
          <p className="text-sm">{t("newPassword")}</p>
          <p className="mt-1 font-mono text-lg font-bold break-all">{password}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-clay">
          {tf(`errors.${error}`)}
        </p>
      )}
    </div>
  );
}
