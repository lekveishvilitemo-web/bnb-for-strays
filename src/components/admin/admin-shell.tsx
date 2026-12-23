import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LogoutButton } from "../account/account-forms";

const tabs = { activity: "/admin", dogs: "/admin/dogs", places: "/admin/places", organizations: "/admin/organizations" } as const;

export function AdminShell({
  current,
  title,
  waiting,
  children,
}: {
  current: keyof typeof tabs;
  title: string;
  /** Organizations waiting for a decision, shown on their tab. */
  waiting: number;
  children: ReactNode;
}) {
  const t = useTranslations("Admin");
  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium text-soft">{t("area")}</p>
        <LogoutButton />
      </div>
      <nav aria-label={t("area")} className="mt-4 flex flex-wrap gap-2">
        {Object.entries(tabs).map(([name, href]) => (
          <Link
            key={name}
            href={href}
            aria-current={name === current ? "page" : undefined}
            className={`rounded-full border px-4 py-2 font-medium ${
              name === current ? "border-forest bg-mint text-forest-dark" : "border-line bg-paper text-soft hover:bg-sand"
            }`}
          >
            {t(`tab.${name as keyof typeof tabs}`)}
            {name === "organizations" && waiting > 0 && (
              <span className="ml-2 rounded-full bg-clay px-2 py-0.5 text-sm text-white">{t("waitingCount", { count: waiting })}</span>
            )}
          </Link>
        ))}
      </nav>
      <h1 className="mt-8 text-3xl font-bold break-words">{title}</h1>
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function SearchBox({ label, query }: { label: string; query: string }) {
  const t = useTranslations("Admin");
  return (
    <form className="mb-6 flex max-w-md gap-2">
      <input
        type="search"
        name="q"
        defaultValue={query}
        maxLength={100}
        aria-label={label}
        placeholder={label}
        className="min-w-0 flex-1 rounded-full border border-line bg-paper px-5 py-2.5 placeholder:text-soft"
      />
      <button className="rounded-full bg-forest px-5 py-2.5 font-medium text-white hover:bg-forest-dark">{t("search")}</button>
    </form>
  );
}

/** One row in an admin list. The whole row opens the item. */
export function AdminRow({ href, photoUrl, title, lines }: { href: string; photoUrl: string | null; title: string; lines: (string | null)[] }) {
  return (
    <li className="relative flex items-center gap-4 rounded-2xl border border-line bg-paper p-3 hover:bg-sand">
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl bg-sand object-cover" />
      ) : (
        <div className="size-16 shrink-0 rounded-xl bg-sand" />
      )}
      <div className="min-w-0">
        <Link href={href} className="font-bold break-words after:absolute after:inset-0">
          {title}
        </Link>
        <p className="text-sm break-words text-soft">{lines.filter(Boolean).join(" · ")}</p>
      </div>
    </li>
  );
}
