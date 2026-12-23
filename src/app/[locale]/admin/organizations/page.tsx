import { getTranslations } from "next-intl/server";
import { AdminRow, AdminShell } from "@/components/admin/admin-shell";
import type { ManagedOrganization } from "@/lib/organizations";
import { requireAdmin } from "@/server/guards";
import { getManagedOrganizations } from "@/server/organizations";

export const metadata = { robots: { index: false } };

const needsDecision = ({ status, pending }: ManagedOrganization) => status === "pending" || (status === "approved" && pending !== null);

export default async function AdminOrganizationsPage({ params }: PageProps<"/[locale]/admin/organizations">) {
  await requireAdmin((await params).locale);
  const t = await getTranslations("Admin");
  const organizations = await getManagedOrganizations();
  const waiting = organizations.filter(needsDecision);
  const rest = organizations.filter((organization) => !needsDecision(organization));

  const list = (items: ManagedOrganization[]) => (
    <ul className="space-y-2">
      {items.map((item) => (
        <AdminRow
          key={item.id}
          href={`/admin/organizations/${item.id}`}
          photoUrl={item.logoUrl}
          title={item.name}
          lines={[item.status === "approved" && item.pending ? t("changesWaiting") : t(`organizationStatus.${item.status}`), item.shortDescription]}
        />
      ))}
    </ul>
  );

  return (
    <AdminShell current="organizations" title={t("tab.organizations")} waiting={waiting.length}>
      <h2 className="mb-3 text-xl font-bold">{t("waitingTitle")}</h2>
      {waiting.length ? list(waiting) : <p className="text-soft">{t("nothingWaiting")}</p>}
      {rest.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-xl font-bold">{t("otherOrganizations")}</h2>
          {list(rest)}
        </>
      )}
    </AdminShell>
  );
}
