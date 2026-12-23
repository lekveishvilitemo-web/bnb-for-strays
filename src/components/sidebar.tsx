"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Brand } from "./brand";
import { Icon } from "./icons";
import { LanguageSwitcher } from "./language-switcher";

const items = [
  { key: "home", href: "/" },
  { key: "map", href: "/map" },
  { key: "organizations", href: "/organizations" },
  { key: "contribute", href: "/contribute" },
  { key: "about", href: "/about" },
] as const;

export function Sidebar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-line bg-paper lg:h-dvh lg:w-72 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <div className="flex items-center justify-between px-4 py-2 lg:hidden">
        <Brand compact />
        <button
          type="button"
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? t("closeMenu") : t("openMenu")}
          onClick={() => setOpen(!open)}
          className="rounded-full p-3 hover:bg-sand"
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
      </div>

      <div
        id="site-menu"
        className={`${open ? "flex" : "hidden"} max-h-[calc(100dvh-4rem)] flex-col gap-6 overflow-y-auto px-4 pt-2 pb-6 lg:flex lg:min-h-full lg:max-h-none lg:py-6`}
      >
        <div className="hidden lg:block">
          <Brand />
        </div>

        <nav aria-label={t("label")}>
          <ul className="space-y-1">
            {items.map(({ key, href }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <li key={key}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl px-4 py-3 font-medium transition-colors ${
                      active
                        ? "bg-mint text-forest-dark"
                        : "text-soft hover:bg-sand hover:text-ink"
                    }`}
                  >
                    <Icon name={key} />
                    {t(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="space-y-4 lg:mt-auto">
          <LanguageSwitcher />
          <p className="px-2 text-sm text-soft">{t("freeNote")}</p>
        </div>
      </div>
    </header>
  );
}
