import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/dogs/report-form";
import { PageShell } from "@/components/page-shell";
import { routing } from "@/i18n/routing";
import { parseIdentifier } from "@/lib/dogs";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contribute");
  return { title: t("title") };
}

export default async function ContributePage({ params, searchParams }: PageProps<"/[locale]/contribute">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Contribute");
  const { dog } = await searchParams;
  const identifier = typeof dog === "string" ? (parseIdentifier(dog)?.value ?? "") : "";

  return (
    <PageShell title={t("title")} intro={t("intro")}>
      <h2 className="mb-6 text-2xl font-bold">{t("dogTitle")}</h2>
      <ReportForm key={identifier} initialIdentifier={identifier} />
    </PageShell>
  );
}
