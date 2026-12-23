import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/components/account/account-forms";
import { PageShell } from "@/components/page-shell";
import { Link, redirect } from "@/i18n/navigation";
import { getMember } from "@/server/auth";
import { readLocale } from "@/server/guards";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return { title: t("login") };
}

export default async function LoginPage({ params }: PageProps<"/[locale]/account/login">) {
  const locale = readLocale((await params).locale);
  if (await getMember()) return redirect({ href: "/account", locale });
  const t = await getTranslations("Account");
  return (
    <PageShell title={t("login")} intro={t("loginIntro")}>
      <SignInForm mode="login" />
      <p className="mt-8">
        {t("noAccount")}{" "}
        <Link href="/account/register" className="font-medium text-forest underline underline-offset-4">
          {t("registerLink")}
        </Link>
      </p>
      <p className="mt-3 max-w-md text-soft">{t("forgotPassword")}</p>
    </PageShell>
  );
}
