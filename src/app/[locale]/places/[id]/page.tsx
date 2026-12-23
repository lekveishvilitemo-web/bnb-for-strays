import { cache } from "react";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { EstablishmentDetails } from "@/components/establishments/establishment-details";
import { PageShell } from "@/components/page-shell";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { findEstablishment } from "@/server/establishments";

const load = cache(async (id: string) => (/^\d{1,9}$/.test(id) ? findEstablishment(Number(id)) : null));

export async function generateMetadata({ params }: PageProps<"/[locale]/places/[id]">): Promise<Metadata> {
  return { title: (await load((await params).id))?.name };
}

export default async function PlacePage({ params }: PageProps<"/[locale]/places/[id]">) {
  const { locale, id } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const place = await load(id);

  if (!place) {
    const t = await getTranslations("Place");
    return (
      <PageShell title={t("missingTitle")} intro={t("missingBody")}>
        <Link href="/map" className="font-medium text-forest underline underline-offset-4">
          {t("backToMap")}
        </Link>
      </PageShell>
    );
  }
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <EstablishmentDetails place={place} heading="h1" />
    </div>
  );
}
