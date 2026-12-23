"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useTranslations } from "next-intl";
import { itemTitle, type Category, type MapItem, type Place } from "@/lib/map";
import { categoryStyle, categorySvg } from "./category-style";

const GEORGIA = L.latLngBounds([41.05, 39.95], [43.6, 46.75]);
const TILE_URL =
  process.env.NEXT_PUBLIC_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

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
  const labels = { zoomIn: t("zoomIn"), zoomOut: t("zoomOut"), credit: t("mapCredit"), fix: t("fixMap") };
  const { zoomIn, zoomOut, credit, fix } = labels;

  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, {
      zoomControl: false,
      minZoom: 6,
      maxZoom: 19,
      maxBounds: GEORGIA.pad(0.5),
    }).fitBounds(GEORGIA);
    L.control.zoom({ position: "topright", zoomInTitle: zoomIn, zoomOutTitle: zoomOut }).addTo(instance);
    L.tileLayer(TILE_URL, {
      maxZoom: 19,
      attribution: `&copy; <a href="https://www.openstreetmap.org/copyright">${credit}</a> | <a href="https://www.openstreetmap.org/fixthemap">${fix}</a>`,
    }).addTo(instance);
    map.current = instance;

    const observer = new ResizeObserver(() => instance.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      instance.remove();
      map.current = null;
    };
  }, [zoomIn, zoomOut, credit, fix]);

  useEffect(() => {
    if (!map.current) return;
    const layer = L.layerGroup().addTo(map.current);
    const icon = L.divIcon({
      className: "",
      html: `<span class="map-pin" style="--pin:${categoryStyle[category].color}">${categorySvg(category)}</span>`,
      iconSize: [44, 52],
      iconAnchor: [22, 50],
    });
    for (const item of items) {
      const marker = L.marker([item.lat, item.lng], { icon, title: itemTitle(item) })
        .on("click", () => onSelect(item))
        .addTo(layer);
      const element = marker.getElement();
      element?.setAttribute("aria-label", itemTitle(item));
      element?.setAttribute("data-category", category);
      element?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(item);
        }
      });
    }
    return () => {
      layer.remove();
    };
  }, [category, items, onSelect]);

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
