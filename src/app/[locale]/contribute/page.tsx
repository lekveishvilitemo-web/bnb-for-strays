import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageShell, PendingNotice } from "@/components/page-shell";
import { routing } from "@/i18n/routing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contribute");
  return { title: t("title") };
}

export default async function ContributePage({ params }: PageProps<"/[locale]/contribute">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Contribute");

  return (
    <PageShell title={t("title")} intro={t("intro")}>
      <PendingNotice />
    </PageShell>
  );
}
