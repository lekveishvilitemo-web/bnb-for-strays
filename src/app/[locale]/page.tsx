import Image from "next/image";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import restingDog from "../../../public/photos/tbilisi-dog-resting.webp";
import whiteDog from "../../../public/photos/tbilisi-dog-white.webp";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("Home");

  const goals = [
    { title: t("goal1Title"), body: t("goal1Body") },
    { title: t("goal2Title"), body: t("goal2Body") },
    { title: t("goal3Title"), body: t("goal3Body") },
  ];
  const steps = [
    { title: t("step1Title"), body: t("step1Body") },
    { title: t("step2Title"), body: t("step2Body") },
    { title: t("step3Title"), body: t("step3Body") },
  ];
  const ways = [
    { title: t("help1Title"), body: t("help1Body"), link: t("help1Link"), href: "/contribute" },
    { title: t("help2Title"), body: t("help2Body"), link: t("help2Link"), href: "/organizations" },
    { title: t("help3Title"), body: t("help3Body"), link: t("help3Link"), href: "/map" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-20 px-5 py-8 sm:px-8 lg:space-y-28 lg:py-12">
      <section className="grid items-center gap-8 xl:grid-cols-[1fr_1.1fr] xl:gap-12">
        <div>
          <h1 className="text-4xl leading-tight font-bold sm:text-5xl sm:leading-tight">
            {t("title")}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-soft">{t("intro")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/map"
              className="rounded-full bg-forest px-6 py-3 font-medium text-white transition-colors hover:bg-forest-dark"
            >
              {t("ctaMap")}
            </Link>
            <Link
              href="/contribute"
              className="rounded-full bg-sand px-6 py-3 font-medium transition-colors hover:bg-line"
            >
              {t("ctaContribute")}
            </Link>
          </div>
        </div>
        <Image
          src={restingDog}
          alt={t("heroAlt")}
          preload
          placeholder="blur"
          sizes="(min-width: 1280px) 560px, (min-width: 1024px) calc(100vw - 22rem), 100vw"
          className="aspect-[4/3] w-full rounded-[2rem] object-cover object-[65%_50%]"
        />
      </section>

      <section className="grid items-center gap-8 md:grid-cols-[2fr_3fr] md:gap-12">
        <Image
          src={whiteDog}
          alt={t("whyAlt")}
          placeholder="blur"
          sizes="(min-width: 768px) 400px, 100vw"
          className="aspect-square w-full rounded-[2rem] object-cover"
        />
        <div>
          <h2 className="text-3xl font-bold">{t("whyTitle")}</h2>
          <p className="mt-5 text-lg text-soft">{t("whyBody1")}</p>
          <p className="mt-4 text-lg text-soft">{t("whyBody2")}</p>
        </div>
      </section>

      <section>
        <h2 className="text-3xl font-bold">{t("goalsTitle")}</h2>
        <dl className="mt-6 divide-y divide-line border-y border-line">
          {goals.map((goal) => (
            <div key={goal.title} className="grid gap-1 py-5 md:grid-cols-[2fr_3fr] md:gap-12">
              <dt className="text-lg font-bold">{goal.title}</dt>
              <dd className="text-soft">{goal.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="rounded-[2rem] bg-mint p-7 sm:p-10">
        <h2 className="text-3xl font-bold">{t("howTitle")}</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title}>
              <span
                aria-hidden="true"
                className="grid size-11 place-items-center rounded-full bg-forest text-lg font-bold text-white"
              >
                {index + 1}
              </span>
              <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
              <p className="mt-2 text-forest-dark">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-3xl font-bold">{t("helpTitle")}</h2>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {ways.map((way) => (
            <li key={way.href} className="flex flex-col rounded-3xl border border-line bg-paper p-6">
              <h3 className="text-xl font-bold">{way.title}</h3>
              <p className="mt-2 mb-5 text-soft">{way.body}</p>
              <Link
                href={way.href}
                className="mt-auto self-start font-medium text-forest underline underline-offset-4 hover:text-forest-dark"
              >
                {way.link}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
