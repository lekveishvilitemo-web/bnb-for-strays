import { useTranslations } from "next-intl";
import { PageShell } from "@/components/page-shell";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("NotFound");
  return (
    <PageShell title={t("title")} intro={t("body")}>
      <Link
        href="/"
        className="inline-block rounded-full bg-forest px-6 py-3 font-medium text-white hover:bg-forest-dark"
      >
        {t("back")}
      </Link>
    </PageShell>
  );
}
