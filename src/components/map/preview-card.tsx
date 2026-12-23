"use client";

import { useFormatter, useTranslations } from "next-intl";
import { itemTitle, type Category, type MapItem } from "@/lib/map";
import { Icon } from "../icons";
import { CategoryIcon } from "./category-style";

export function PreviewCard({
  item,
  category,
  onClose,
  onOpen,
}: {
  item: MapItem;
  category: Category;
  onClose: () => void;
  /** Opens the full profile. Missing for categories that have none yet. */
  onOpen?: () => void;
}) {
  const t = useTranslations("Map");
  const format = useFormatter();

  const lines =
    item.kind === "dog"
      ? [
          item.breed,
          item.areaName,
          t("lastSeen", {
            date: format.dateTime(new Date(item.lastSeenAt), { dateStyle: "medium" }),
          }),
        ]
      : [item.address, item.phone];

  return (
    <section
      aria-label={t("previewLabel")}
      className="absolute inset-x-3 bottom-8 z-10 flex gap-4 rounded-3xl bg-paper p-3 shadow-xl sm:right-auto sm:w-96"
    >
      {item.photoUrl ? (
        // Uploaded photos are already resized, so no further processing is needed.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.photoUrl}
          alt={t("photoOf", { name: itemTitle(item) })}
          className="size-28 shrink-0 rounded-2xl object-cover"
        />
      ) : (
        <div className="grid size-28 shrink-0 place-items-center rounded-2xl bg-sand">
          <CategoryIcon category={category} />
        </div>
      )}
      <div className="min-w-0 flex-1 py-1 pr-9">
        <h2 className="text-lg font-bold break-words">{itemTitle(item)}</h2>
        {lines.filter(Boolean).map((line) => (
          <p key={line} className="mt-0.5 text-sm break-words text-soft">
            {line}
          </p>
        ))}
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="mt-1 text-left text-sm font-medium text-forest underline underline-offset-4 after:absolute after:inset-0 after:rounded-3xl"
          >
            {t("viewProfile")}
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t("closePreview")}
        className="absolute top-2 right-2 z-10 rounded-full p-2 hover:bg-sand"
      >
        <Icon name="close" />
      </button>
    </section>
  );
}
