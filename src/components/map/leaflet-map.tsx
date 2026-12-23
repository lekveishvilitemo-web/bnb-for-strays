"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import { useTranslations } from "next-intl";
import { itemTitle, type Category, type MapItem, type Place } from "@/lib/map";
import { categoryStyle } from "./category-style";
import { createGeorgiaMap, pinIcon } from "./base-map";

export default function LeafletMap({
  category,
  items,
  place,
  onSelect,
}: {
  category: Category;
  items: MapItem[];
  place: Place | null;
  onSelect: (item: MapItem) => void;
}) {
  const t = useTranslations("Map");
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const zoomIn = t("zoomIn");
  const zoomOut = t("zoomOut");
  const credit = t("mapCredit");
  const fix = t("fixMap");

  useEffect(() => {
    if (!container.current) return;
    const created = createGeorgiaMap(container.current, { zoomIn, zoomOut, credit, fix });
    map.current = created.map;
    return () => {
      created.destroy();
      map.current = null;
    };
  }, [zoomIn, zoomOut, credit, fix]);

  useEffect(() => {
    if (!map.current) return;
    // Dogs in the same street can share one position, so close pins form a group
    // that spreads out when opened. Otherwise some could never be clicked.
    const layer = new MarkerClusterGroup({
      maxClusterRadius: 40,
      showCoverageOnHover: false,
      clusterLabel: (cluster) => t("group", { count: cluster.getChildCount() }),
      iconCreateFunction: (cluster) =>
        L.divIcon({
          className: "",
          html: `<span class="map-group" style="--pin:${categoryStyle[category].color}">${cluster.getChildCount()}</span>`,
          iconSize: [48, 48],
        }),
    });
    const icon = pinIcon(category);
    for (const item of items) {
      const marker = L.marker([item.lat, item.lng], { icon, title: itemTitle(item) });
      marker.on("click", () => onSelect(item));
      marker.on("add", () => {
        const element = marker.getElement();
        element?.setAttribute("aria-label", itemTitle(item));
        element?.setAttribute("data-category", category);
        element?.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect(item);
          }
        });
      });
      layer.addLayer(marker);
    }
    // The plugin runs on Leaflet 1.9, but its types describe Leaflet 2.
    const group = layer as unknown as L.Layer;
    group.addTo(map.current);
    return () => {
      group.remove();
    };
  }, [category, items, onSelect, t]);

  useEffect(() => {
    if (!map.current || !place) return;
    const marker = L.circleMarker([place.lat, place.lng], {
      radius: 11,
      color: "#2e2624",
      weight: 3,
      fillColor: "#fffdf8",
      fillOpacity: 0.7,
      interactive: false,
    }).addTo(map.current);
    map.current.setView([place.lat, place.lng], 14);
    return () => {
      marker.remove();
    };
  }, [place]);

  return <div ref={container} role="region" aria-label={t("mapLabel")} className="absolute inset-0 z-0" />;
}
