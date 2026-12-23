import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OrganizationList } from "@/components/organizations/organization-list";
import { PageShell } from "@/components/page-shell";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getPublicOrganizations } from "@/server/organizations";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Organizations");
  return { title: t("title") };
}

export default async function OrganizationsPage({ params }: PageProps<"/[locale]/organizations">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  await connection(); // Always read the current list, never a copy made while building.
  const t = await getTranslations("Organizations");
  const organizations = await getPublicOrganizations();

  return (
    <PageShell title={t("title")} intro={t("intro")}>
      {organizations.length > 0 ? (
        <OrganizationList organizations={organizations} />
      ) : (
        <p className="rounded-3xl bg-sand p-8 text-lg">{t("empty")}</p>
      )}
      <section className="mt-12 rounded-3xl bg-mint p-7">
        <h2 className="text-xl font-bold">{t("joinTitle")}</h2>
        <p className="mt-2 max-w-2xl">{t("joinBody")}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/account/register" className="rounded-full bg-forest px-6 py-3 font-medium text-white hover:bg-forest-dark">
            {t("register")}
          </Link>
          <Link href="/account/login" className="rounded-full bg-paper px-6 py-3 font-medium hover:bg-sand">
            {t("login")}
          </Link>
        </div>
      </section>
    </PageShell>
  );
}
