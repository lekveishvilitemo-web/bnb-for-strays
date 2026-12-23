import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { georgiaBounds, type Category } from "@/lib/map";
import { categoryStyle, categorySvg } from "./category-style";

const { south, west, north, east } = georgiaBounds;
const GEORGIA = L.latLngBounds([south, west], [north, east]);
const TILE_URL =
  process.env.NEXT_PUBLIC_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export type MapLabels = { zoomIn: string; zoomOut: string; credit: string; fix: string };

/** The map of Georgia shared by the Map page and the report form. */
export function createGeorgiaMap(container: HTMLElement, labels: MapLabels) {
  const map = L.map(container, {
    zoomControl: false,
    minZoom: 6,
    maxZoom: 19,
    maxBounds: GEORGIA.pad(0.5),
  }).fitBounds(GEORGIA);
  L.control
    .zoom({ position: "topright", zoomInTitle: labels.zoomIn, zoomOutTitle: labels.zoomOut })
    .addTo(map);
  L.tileLayer(TILE_URL, {
    maxZoom: 19,
    attribution: `&copy; <a href="https://www.openstreetmap.org/copyright">${labels.credit}</a> | <a href="https://www.openstreetmap.org/fixthemap">${labels.fix}</a>`,
  }).addTo(map);

  const observer = new ResizeObserver(() => map.invalidateSize());
  observer.observe(container);
  return {
    map,
    destroy() {
      observer.disconnect();
      map.remove();
    },
  };
}

export const pinIcon = (category: Category) =>
  L.divIcon({
    className: "",
    html: `<span class="map-pin" style="--pin:${categoryStyle[category].color}">${categorySvg(category)}</span>`,
    iconSize: [44, 52],
    iconAnchor: [22, 50],
  });
