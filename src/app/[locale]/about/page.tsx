import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/page-shell";
import { routing } from "@/i18n/routing";

const photos = [
  {
    key: "creditResting",
    author: "Nikolai Bulykin",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    url: "https://commons.wikimedia.org/wiki/File:%D0%A2%D0%B1%D0%B8%D0%BB%D0%B8%D1%81%D0%B8,_%D1%81%D0%BE%D0%B1%D0%B0%D0%BA%D0%B0_%D0%BD%D0%B0_%D0%91%D0%BE%D1%82%D0%B0%D0%BD%D0%B8%D1%87%D0%B5%D1%81%D0%BA%D0%BE%D0%B9_(1).jpg",
  },
  {
    key: "creditWhite",
    author: "Jasperjburgess",
    license: "CC0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    url: "https://commons.wikimedia.org/wiki/File:White_Street_Dog_in_Tbilisi,_Georgia.jpg",
  },
] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("About");
  return { title: t("title") };
}

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("About");

  return (
    <PageShell title={t("title")} intro={t("intro")}>
      <div className="max-w-2xl space-y-10">
        <section>
          <h2 className="text-2xl font-bold">{t("communityTitle")}</h2>
          <p className="mt-3 text-soft">{t("communityBody")}</p>
        </section>
        <section>
          <h2 className="text-2xl font-bold">{t("privacyTitle")}</h2>
          <p className="mt-3 text-soft">{t("privacyBody")}</p>
        </section>
        <section>
          <h2 className="text-2xl font-bold">{t("creditsTitle")}</h2>
          <p className="mt-3 text-soft">{t("creditsBody")}</p>
          <ul className="mt-4 space-y-2">
            {photos.map((photo) => (
              <li key={photo.key} className="text-soft">
                <a href={photo.url} className="text-forest underline underline-offset-4">
                  {t(photo.key)}
                </a>
                {" · "}
                {photo.author}
                {" · "}
                <a href={photo.licenseUrl} className="text-forest underline underline-offset-4">
                  {photo.license}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
