"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { useTranslations } from "next-intl";
import type { Category, Coordinates, Place } from "@/lib/map";
import { createGeorgiaMap, pinIcon } from "./base-map";

export default function LocationMap({
  category,
  value,
  place,
  onChange,
}: {
  category: Category;
  value: Coordinates | null;
  place: Place | null;
  onChange: (value: Coordinates) => void;
}) {
  const t = useTranslations("Map");
  const tr = useTranslations("Form");
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const zoomIn = t("zoomIn");
  const zoomOut = t("zoomOut");
  const credit = t("mapCredit");
  const fix = t("fixMap");

  useEffect(() => {
    if (!container.current) return;
    const created = createGeorgiaMap(container.current, { zoomIn, zoomOut, credit, fix });
    created.map.on("click", (event) => onChange({ lat: event.latlng.lat, lng: event.latlng.lng }));
    map.current = created.map;
    return () => {
      created.destroy();
      map.current = null;
    };
  }, [zoomIn, zoomOut, credit, fix, onChange]);

  useEffect(() => {
    if (map.current && place) map.current.setView([place.lat, place.lng], 15);
  }, [place]);

  useEffect(() => {
    if (!map.current || !value) return;
    const marker = L.marker([value.lat, value.lng], {
      icon: pinIcon(category),
      interactive: false,
      keyboard: false,
    }).addTo(map.current);
    return () => {
      marker.remove();
    };
  }, [category, value]);

  return (
    <>
      <div className="relative isolate h-80 overflow-hidden rounded-3xl border border-line bg-sand">
        <div ref={container} role="region" aria-label={tr("locationMap")} className="absolute inset-0 z-0" />
      </div>
      {/* Lets people place the pin without a mouse: move the map with the arrow keys first. */}
      <button
        type="button"
        onClick={() => {
          const center = map.current?.getCenter();
          if (center) onChange({ lat: center.lat, lng: center.lng });
        }}
        className="mt-2 font-medium text-forest underline underline-offset-4"
      >
        {tr("useCentre")}
      </button>
    </>
  );
}
