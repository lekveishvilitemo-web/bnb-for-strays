import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

export function PageShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-lg text-soft">{intro}</p>
      <div className="mt-10">{children}</div>
    </div>
  );
}

/** Honest stand-in for pages scheduled in a later development stage. */
export function PendingNotice() {
  const t = useTranslations("Pending");
  return (
    <div className="rounded-3xl bg-sand p-8">
      <h2 className="text-xl font-bold">{t("title")}</h2>
      <p className="mt-2 text-soft">{t("body")}</p>
    </div>
  );
}
