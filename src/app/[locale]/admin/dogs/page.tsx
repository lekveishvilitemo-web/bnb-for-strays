import { getTranslations } from "next-intl/server";
import { AdminRow, AdminShell, SearchBox } from "@/components/admin/admin-shell";
import { dogIdentifier } from "@/lib/dogs";
import { countWaiting, searchDogs } from "@/server/admin";
import { requireAdmin } from "@/server/guards";

export const metadata = { robots: { index: false } };

export default async function AdminDogsPage({ params, searchParams }: PageProps<"/[locale]/admin/dogs">) {
  await requireAdmin((await params).locale);
  const t = await getTranslations("Admin");
  const td = await getTranslations("Dog");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const [dogs, waiting] = await Promise.all([searchDogs(query), countWaiting()]);
  return (
    <AdminShell current="dogs" title={t("tab.dogs")} waiting={waiting}>
      <SearchBox label={t("searchDogs")} query={query} />
      {dogs.length === 0 && <p className="text-soft">{t("nothing")}</p>}
      <ul className="space-y-2">
        {dogs.map((dog) => (
          <AdminRow
            key={dog.id}
            href={`/admin/dogs/${dog.id}`}
            photoUrl={dog.photoUrl}
            title={dogIdentifier(dog)}
            lines={[td(`statuses.${dog.status}`), dog.breed, dog.areaName]}
          />
        ))}
      </ul>
      {dogs.length === 100 && <p className="mt-4 text-soft">{t("first100")}</p>}
    </AdminShell>
  );
}
