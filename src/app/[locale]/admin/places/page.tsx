import { getTranslations } from "next-intl/server";
import { AdminRow, AdminShell, SearchBox } from "@/components/admin/admin-shell";
import { countWaiting, searchPlaces } from "@/server/admin";
import { requireAdmin } from "@/server/guards";

export const metadata = { robots: { index: false } };

export default async function AdminPlacesPage({ params, searchParams }: PageProps<"/[locale]/admin/places">) {
  await requireAdmin((await params).locale);
  const t = await getTranslations("Admin");
  const tp = await getTranslations("Place");
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const [places, waiting] = await Promise.all([searchPlaces(query), countWaiting()]);
  return (
    <AdminShell current="places" title={t("tab.places")} waiting={waiting}>
      <SearchBox label={t("searchPlaces")} query={query} />
      {places.length === 0 && <p className="text-soft">{t("nothing")}</p>}
      <ul className="space-y-2">
        {places.map((place) => (
          <AdminRow
            key={place.id}
            href={`/admin/places/${place.id}`}
            photoUrl={place.photoUrl}
            title={place.name}
            lines={[tp(`type.${place.type}`), place.address]}
          />
        ))}
      </ul>
      {places.length === 100 && <p className="mt-4 text-soft">{t("first100")}</p>}
    </AdminShell>
  );
}
