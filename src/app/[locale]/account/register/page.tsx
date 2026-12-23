import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/components/account/account-forms";
import { PageShell } from "@/components/page-shell";
import { Link, redirect } from "@/i18n/navigation";
import { getMember } from "@/server/auth";
import { readLocale } from "@/server/guards";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return { title: t("registerTitle") };
}

export default async function RegisterPage({ params }: PageProps<"/[locale]/account/register">) {
  const locale = readLocale((await params).locale);
  if (await getMember()) return redirect({ href: "/account", locale });
  const t = await getTranslations("Account");
  return (
    <PageShell title={t("registerTitle")} intro={t("registerIntro")}>
      <SignInForm mode="register" />
      <p className="mt-8">
        {t("haveAccount")}{" "}
        <Link href="/account/login" className="font-medium text-forest underline underline-offset-4">
          {t("login")}
        </Link>
      </p>
    </PageShell>
  );
}
