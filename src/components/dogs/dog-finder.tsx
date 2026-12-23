"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { parseIdentifier } from "@/lib/dogs";

/** Opens a dog's page by its number, including adopted and deceased dogs. */
export function DogFinder() {
  const t = useTranslations("Dog");
  const router = useRouter();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const identifier = parseIdentifier(value);
    setInvalid(!identifier);
    if (identifier) router.push(`/dogs/${identifier.value}`);
  }

  return (
    <form onSubmit={submit} className="mt-6 max-w-xl">
      <label htmlFor="find-dog" className="font-bold">
        {t("findLabel")}
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="find-dog"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={60}
          autoComplete="off"
          aria-invalid={invalid}
          aria-describedby="find-dog-note"
          className="min-w-0 flex-1 rounded-full border border-line bg-paper px-5 py-2.5"
        />
        <button type="submit" className="rounded-full bg-sand px-5 py-2.5 font-medium hover:bg-line">
          {t("findButton")}
        </button>
      </div>
      <p id="find-dog-note" role="status" className={`mt-2 text-sm ${invalid ? "text-clay" : "text-soft"}`}>
        {invalid ? t("findInvalid") : t("findHint")}
      </p>
    </form>
  );
}
