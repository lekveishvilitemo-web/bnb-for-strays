import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ReportForm } from "@/components/dogs/report-form";
import { AdoptableDogForm } from "@/components/establishments/adoptable-dog-form";
import { EstablishmentForm } from "@/components/establishments/establishment-form";
import { CategoryIcon } from "@/components/map/category-style";
import { PageShell } from "@/components/page-shell";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { parseIdentifier } from "@/lib/dogs";
import { establishmentTypes, typeCategory } from "@/lib/establishments";
import { findEstablishment } from "@/server/establishments";

const forms = ["dog", ...establishmentTypes] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contribute");
  return { title: t("title") };
}

export default async function ContributePage({ params, searchParams }: PageProps<"/[locale]/contribute">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Contribute");
  const { dog, type, centre } = await searchParams;

  if (typeof centre === "string" && /^\d{1,9}$/.test(centre)) {
    const place = await findEstablishment(Number(centre));
    if (place?.type === "adoption") {
      return (
        <PageShell title={t("adoptableTitle")} intro={t("adoptableIntro", { name: place.name })}>
          <AdoptableDogForm centreId={place.id} />
        </PageShell>
      );
    }
  }

  const current = forms.find((name) => name === type) ?? "dog";
  const identifier = typeof dog === "string" ? (parseIdentifier(dog)?.value ?? "") : "";
  return (
    <PageShell title={t("title")} intro={t("intro")}>
      <nav aria-label={t("chooseForm")} className="mb-8 flex flex-wrap gap-2">
        {forms.map((name) => (
          <Link
            key={name}
            href={name === "dog" ? "/contribute" : { pathname: "/contribute", query: { type: name } }}
            aria-current={name === current ? "page" : undefined}
            className={`flex items-center gap-2 rounded-full border px-4 py-2 font-medium transition-colors ${
              name === current ? "border-forest bg-mint text-forest-dark" : "border-line bg-paper text-soft hover:bg-sand"
            }`}
          >
            <CategoryIcon category={name === "dog" ? "strays" : typeCategory[name]} />
            {t(`form.${name}`)}
          </Link>
        ))}
      </nav>
      <h2 className="mb-6 text-2xl font-bold">{t(`heading.${current}`)}</h2>
      {current === "dog" ? (
        <ReportForm key={identifier} initialIdentifier={identifier} />
      ) : (
        <EstablishmentForm key={current} type={current} />
      )}
    </PageShell>
  );
}
