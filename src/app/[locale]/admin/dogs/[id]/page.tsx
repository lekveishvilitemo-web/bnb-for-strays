import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/action-button";
import { AdminShell } from "@/components/admin/admin-shell";
import { DogEditor } from "@/components/admin/dog-editor";
import { dogIdentifier } from "@/lib/dogs";
import { countWaiting } from "@/server/admin";
import { findDogById } from "@/server/dogs";
import { requireAdmin } from "@/server/guards";

export const metadata = { robots: { index: false } };

export default async function AdminDogPage({ params }: PageProps<"/[locale]/admin/dogs/[id]">) {
  const { locale, id } = await params;
  await requireAdmin(locale);
  const dog = /^\d{1,9}$/.test(id) ? await findDogById(Number(id)) : null;
  if (!dog) notFound();
  const t = await getTranslations("Admin");
  const name = dogIdentifier(dog);
  return (
    <AdminShell current="dogs" title={name} waiting={await countWaiting()}>
      <DogEditor key={dog.id} dog={dog} />
      <div className="mt-12 border-t border-line pt-6">
        <ActionButton
          url={`/api/admin/dogs/${dog.id}/delete`}
          label={t("deleteDog")}
          tone="danger"
          question={t("deleteQuestion", { name })}
          goTo="/admin/dogs"
        />
      </div>
    </AdminShell>
  );
}
