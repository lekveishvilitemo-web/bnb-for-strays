import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/action-button";
import { AdminRow, AdminShell } from "@/components/admin/admin-shell";
import { EstablishmentForm } from "@/components/establishments/establishment-form";
import { countWaiting, listAdoptableDogs } from "@/server/admin";
import { findEstablishment } from "@/server/establishments";
import { requireAdmin } from "@/server/guards";

export const metadata = { robots: { index: false } };

export default async function AdminPlacePage({ params }: PageProps<"/[locale]/admin/places/[id]">) {
  const { locale, id } = await params;
  await requireAdmin(locale);
  const place = /^\d{1,9}$/.test(id) ? await findEstablishment(Number(id)) : null;
  if (!place) notFound();
  const t = await getTranslations("Admin");
  const dogs = place.type === "adoption" ? await listAdoptableDogs(place.id) : [];
  return (
    <AdminShell current="places" title={place.name} waiting={await countWaiting()}>
      {dogs.length > 0 && (
        <section className="mb-10 max-w-2xl">
          <h2 className="mb-3 text-xl font-bold">{t("centreDogs")}</h2>
          <ul className="space-y-2">
            {dogs.map((dog) => (
              <AdminRow
                key={dog.id}
                href={`/admin/adoptable-dogs/${dog.id}`}
                photoUrl={dog.photoUrl}
                title={dog.name}
                lines={[t(`adoptableStatus.${dog.status}`), dog.breed]}
              />
            ))}
          </ul>
        </section>
      )}
      <EstablishmentForm key={place.id} type={place.type} place={place} />
      <div className="mt-12 border-t border-line pt-6">
        <ActionButton
          url={`/api/admin/places/${place.id}/delete`}
          label={t("deletePlace")}
          tone="danger"
          question={dogs.length ? t("deleteCentreQuestion", { name: place.name }) : t("deleteQuestion", { name: place.name })}
          goTo="/admin/places"
        />
      </div>
    </AdminShell>
  );
}
