import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LogoutButton, PasswordForm } from "@/components/account/account-forms";
import { OrganizationForm } from "@/components/organizations/organization-form";
import { PhotoManager } from "@/components/organizations/photo-manager";
import { PageShell } from "@/components/page-shell";
import { redirect } from "@/i18n/navigation";
import { requireMember } from "@/server/guards";
import { findOwnOrganization } from "@/server/organizations";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({ params }: PageProps<"/[locale]/account">) {
  const { locale } = await params;
  const member = await requireMember(locale);
  if (member.role === "admin") return redirect({ href: "/admin", locale });
  const t = await getTranslations("Account");
  const organization = await findOwnOrganization(member.id);
  const status = !organization ? "new" : organization.status === "approved" && organization.pending ? "review" : organization.status;

  return (
    <PageShell title={t("title")} intro={t("signedInAs", { email: member.email })}>
      <div className="space-y-12">
        <div className="flex max-w-2xl flex-wrap items-start justify-between gap-4 rounded-3xl bg-mint p-5 sm:p-6">
          <div className="min-w-0 flex-1 basis-72">
            <h2 className="text-lg font-bold">{t(`status.${status}.title`)}</h2>
            <p className="mt-1">{t(`status.${status}.body`)}</p>
            {organization?.adminNote && (
              <p className="mt-3 break-words whitespace-pre-line">
                <strong>{t("adminNote")}</strong> {organization.adminNote}
              </p>
            )}
          </div>
          <LogoutButton />
        </div>
        <section>
          <h2 className="mb-6 text-2xl font-bold">{t("profileTitle")}</h2>
          <OrganizationForm organization={organization} suggestedName={member.name} />
        </section>
        {organization && <PhotoManager organizationId={organization.id} photos={organization.photos} />}
        <section>
          <h2 className="mb-6 text-2xl font-bold">{t("changePassword")}</h2>
          <PasswordForm />
        </section>
      </div>
    </PageShell>
  );
}
