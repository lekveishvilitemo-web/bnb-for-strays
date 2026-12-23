import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DogFinder } from "@/components/dogs/dog-finder";
import { MapExplorer } from "@/components/map/map-explorer";
import { routing } from "@/i18n/routing";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Map");
  return { title: t("title") };
}

export default async function MapPage({ params }: PageProps<"/[locale]/map">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Map");

  return (
    <div className="px-4 py-6 sm:px-8">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-1 mb-5 text-soft">{t("intro")}</p>
      <MapExplorer />
      <DogFinder />
    </div>
  );
}
