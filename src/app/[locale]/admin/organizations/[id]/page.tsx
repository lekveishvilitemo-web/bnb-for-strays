import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/action-button";
import { AdminShell } from "@/components/admin/admin-shell";
import { DonationDetails, OrganizationDetails } from "@/components/organizations/organization-details";
import { OrganizationForm } from "@/components/organizations/organization-form";
import { PhotoManager } from "@/components/organizations/photo-manager";
import { countWaiting } from "@/server/admin";
import { requireAdmin } from "@/server/guards";
import { findManagedOrganization } from "@/server/organizations";

export const metadata = { robots: { index: false } };

export default async function AdminOrganizationPage({ params }: PageProps<"/[locale]/admin/organizations/[id]">) {
  const { locale, id } = await params;
  await requireAdmin(locale);
  const organization = /^\d{1,9}$/.test(id) ? await findManagedOrganization(Number(id)) : null;
  if (!organization) notFound();
  const t = await getTranslations("Admin");
  const { name, status, pending } = organization;

  const review = (decision: string) => ({
    url: `/api/admin/organizations/${organization.id}/review`,
    fields: { decision, version: String(organization.version) },
  });

  return (
    <AdminShell current="organizations" title={name} waiting={await countWaiting()}>
      <p className="text-soft">
        {t(`organizationStatus.${status}`)} · {t("loginEmail", { email: organization.loginEmail })}
      </p>
      {organization.adminNote && <p className="mt-2 break-words whitespace-pre-line">{t("noteSent", { note: organization.adminNote })}</p>}

      {status === "approved" && pending && (
        <section className="mt-6 max-w-3xl rounded-3xl border-2 border-clay bg-paper p-5 sm:p-6">
          <h2 className="text-xl font-bold">{t("changesWaiting")}</h2>
          <p className="mt-1 text-soft">{t("changesHint")}</p>
          {pending.name !== name && <p className="mt-4 break-words">{t("newName", { name: pending.name })}</p>}
          <h3 className="mt-4 mb-2 font-bold">{t("newDonation")}</h3>
          {pending.donation ? <DonationDetails donation={pending.donation} /> : <p>{t("noDonation")}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <ActionButton {...review("approveChanges")} label={t("approveChanges")} tone="primary" />
            <ActionButton {...review("rejectChanges")} label={t("rejectChanges")} question={t("rejectChangesQuestion")} noteLabel={t("noteLabel")} />
          </div>
        </section>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {status !== "approved" && <ActionButton {...review("approve")} label={t("approve")} tone="primary" question={t("approveQuestion", { name })} />}
        {status !== "rejected" && (
          <ActionButton
            {...review("reject")}
            label={status === "approved" ? t("hide") : t("reject")}
            question={status === "approved" ? t("hideQuestion", { name }) : t("rejectQuestion", { name })}
            noteLabel={t("noteLabel")}
          />
        )}
      </div>

      <section className="mt-8 rounded-3xl border border-line bg-paper p-5 sm:p-7">
        <OrganizationDetails organization={organization} />
      </section>

      <details className="mt-8">
        <summary className="cursor-pointer text-xl font-bold">{t("editProfile")}</summary>
        <div className="mt-6 space-y-10">
          <OrganizationForm organization={organization} byAdmin />
          <PhotoManager organizationId={organization.id} photos={organization.photos} />
        </div>
      </details>

      <div className="mt-12 flex flex-wrap items-start gap-3 border-t border-line pt-6">
        <ActionButton
          url={`/api/admin/organizations/${organization.id}/password`}
          label={t("resetPassword")}
          question={t("resetPasswordQuestion", { name })}
        />
        <ActionButton
          url={`/api/admin/organizations/${organization.id}/delete`}
          label={t("deleteOrganization")}
          tone="danger"
          question={t("deleteOrganizationQuestion", { name })}
          goTo="/admin/organizations"
        />
      </div>
    </AdminShell>
  );
}
