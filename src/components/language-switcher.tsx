"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const languages = [
  { locale: "ka", label: "ქართული" },
  { locale: "en", label: "English" },
] as const;

export function LanguageSwitcher() {
  const t = useTranslations("Nav");
  const current = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label={t("language")}
      className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1 text-sm"
    >
      {languages.map(({ locale, label }) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          lang={locale}
          aria-current={locale === current ? "true" : undefined}
          className={`rounded-full px-3 py-2 text-center font-medium transition-colors ${
            locale === current
              ? "bg-paper text-ink shadow-sm"
              : "text-soft hover:text-ink"
          }`}
        >
          {label}
        </Link>
      ))}
    </div>
  );
}
