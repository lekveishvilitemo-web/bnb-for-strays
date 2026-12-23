import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function Brand({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("Common");

  return (
    <Link href="/" className="flex items-center gap-3 rounded-2xl">
      <Image
        src="/brand/logo.svg"
        alt={t("logoAlt")}
        width={240}
        height={200}
        unoptimized
        loading="eager"
        className={compact ? "h-12 w-auto" : "h-20 w-auto"}
      />
      <span
        className={`font-bold leading-tight ${compact ? "text-lg" : "text-xl"}`}
      >
        BnB For Strays
      </span>
    </Link>
  );
}
