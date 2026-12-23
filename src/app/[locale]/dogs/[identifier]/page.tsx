import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DogDetails } from "@/components/dogs/dog-details";
import { DogFinder } from "@/components/dogs/dog-finder";
import { PageShell } from "@/components/page-shell";
import { routing } from "@/i18n/routing";
import { parseIdentifier } from "@/lib/dogs";
import { findDog } from "@/server/dogs";

export async function generateMetadata({ params }: PageProps<"/[locale]/dogs/[identifier]">): Promise<Metadata> {
  return { title: parseIdentifier((await params).identifier)?.value };
}

export default async function DogPage({ params }: PageProps<"/[locale]/dogs/[identifier]">) {
  const { locale, identifier: input } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Dog");

  const identifier = parseIdentifier(input);
  const dog = identifier && (await findDog(identifier));

  if (!dog) {
    return (
      <PageShell title={t("missingTitle")} intro={t("missingBody")}>
        <DogFinder />
      </PageShell>
    );
  }
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <DogDetails dog={dog} heading="h1" />
    </div>
  );
}
