import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/action-button";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdoptableDogForm } from "@/components/establishments/adoptable-dog-form";
import { countWaiting, findAdoptableDog } from "@/server/admin";
import { requireAdmin } from "@/server/guards";

export const metadata = { robots: { index: false } };

export default async function AdminAdoptableDogPage({ params }: PageProps<"/[locale]/admin/adoptable-dogs/[id]">) {
  const { locale, id } = await params;
  await requireAdmin(locale);
  const dog = /^\d{1,9}$/.test(id) ? await findAdoptableDog(Number(id)) : null;
  if (!dog) notFound();
  const t = await getTranslations("Admin");
  return (
    <AdminShell current="places" title={dog.name} waiting={await countWaiting()}>
      <AdoptableDogForm key={dog.id} centreId={dog.establishmentId} dog={dog} />
      <div className="mt-12 border-t border-line pt-6">
        <ActionButton
          url={`/api/admin/adoptable-dogs/${dog.id}/delete`}
          label={t("deleteDog")}
          tone="danger"
          question={t("deleteQuestion", { name: dog.name })}
          goTo={`/admin/places/${dog.establishmentId}`}
        />
      </div>
    </AdminShell>
  );
}
