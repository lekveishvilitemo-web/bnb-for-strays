import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { ActionButton } from "@/components/admin/action-button";
import { AdminShell } from "@/components/admin/admin-shell";
import { Link } from "@/i18n/navigation";
import { countWaiting, getSubmissions } from "@/server/admin";
import { requireAdmin } from "@/server/guards";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  return { title: t("area"), robots: { index: false } };
}

const fields = ["breed", "description", "gender", "temperament", "health", "comments", "areaName", "status", "address", "phone", "website", "age", "email", "shortDescription", "volunteering"] as const;

export default async function AdminPage({ params, searchParams }: PageProps<"/[locale]/admin">) {
  await requireAdmin((await params).locale);
  const t = await getTranslations("Admin");
  const format = await getFormatter();
  const requested = Number((await searchParams).page);
  const page = Number.isInteger(requested) && requested > 0 && requested < 10_000 ? requested : 1;
  const [{ items, hasMore }, waiting] = await Promise.all([getSubmissions(page), countWaiting()]);

  return (
    <AdminShell current="activity" title={t("activityTitle")} waiting={waiting}>
      {items.length === 0 && <p className="text-soft">{t("nothing")}</p>}
      <ul className="space-y-3">
        {items.map((item) => {
          const href = item.dogId
            ? `/admin/dogs/${item.dogId}`
            : item.establishmentId
              ? `/admin/places/${item.establishmentId}`
              : `/admin/organizations/${item.organizationId}`;
          const answers = fields.flatMap((name) => {
            const value = item.data[name];
            return typeof value === "string" && value ? [{ name, value }] : [];
          });
          const photo = item.data.photoUrl ?? item.data.logoUrl;
          return (
            <li key={item.id} className="flex flex-wrap items-start gap-4 rounded-2xl border border-line bg-paper p-4">
              {typeof photo === "string" && !item.undoneAt && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" loading="lazy" className="size-20 shrink-0 rounded-xl bg-sand object-cover" />
              )}
              <div className="min-w-0 flex-1 basis-60">
                <p className="text-sm text-soft">
                  {format.dateTime(item.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                </p>
                <p>
                  {t(`kind.${item.kind}`)}{" "}
                  <Link href={href} className="font-bold break-words text-forest underline underline-offset-4">
                    {item.name}
                  </Link>
                </p>
                {answers.length > 0 && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-sm font-medium">{t("whatWasSent")}</summary>
                    <dl className="mt-2 space-y-1 text-sm">
                      {answers.map(({ name, value }) => (
                        <div key={name}>
                          <dt className="inline text-soft">{t(`field.${name}`)}: </dt>
                          <dd className="inline break-words whitespace-pre-line">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </div>
              {item.canUndo && (
                <ActionButton url={`/api/admin/submissions/${item.id}/undo`} label={t("undo")} question={t("undoQuestion", { name: item.name })} />
              )}
              {item.undoneAt && <p className="text-sm font-medium text-soft">{t("undone")}</p>}
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex gap-4">
        {page > 1 && (
          <Link href={{ pathname: "/admin", query: { page: page - 1 } }} className="font-medium text-forest underline underline-offset-4">
            {t("newer")}
          </Link>
        )}
        {hasMore && (
          <Link href={{ pathname: "/admin", query: { page: page + 1 } }} className="font-medium text-forest underline underline-offset-4">
            {t("older")}
          </Link>
        )}
      </div>
    </AdminShell>
  );
}
