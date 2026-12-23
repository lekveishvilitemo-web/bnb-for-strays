import type { Category } from "@/lib/map";

/** Static drawings only: this markup is also inserted directly into map pins. */
export const categoryStyle: Record<Category, { color: string; icon: string }> = {
  strays: {
    color: "#9c5524",
    icon: '<path d="M8 6.500c2.500-1.700 5.500-1.700 8 0V13c0 4-1.500 6.500-4 6.500S8 17 8 13z"/><path d="M8 6.500C4.500 5 2.500 9 3 13.500c.3 2.200 3.200 2 3.800-.2L8 9.500M16 6.500c3.500-1.500 5.500 2.500 5 7-.3 2.200-3.200 2-3.800-.2L16 9.500" fill="currentColor"/><path d="M10.300 10.500v.01M13.700 10.500v.01M11 14.500h2l-1 1.200z"/>',
  },
  vets: {
    color: "#2c6a80",
    icon: '<path d="M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z"/>',
  },
  petshops: {
    color: "#805080",
    icon: '<path d="M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1"/>',
  },
  adoption: {
    color: "#3f6242",
    icon: '<path d="m4 11 8-7 8 7v9H4z"/><path d="M12 17s-3-1.800-3-3.800a1.500 1.500 0 0 1 3-.5 1.500 1.500 0 0 1 3 .5c0 2-3 3.800-3 3.800z"/>',
  },
};

export function categorySvg(category: Category) {
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${categoryStyle[category].icon}</svg>`;
}

export function CategoryIcon({ category }: { category: Category }) {
  return (
    <span
      className="shrink-0"
      style={{ color: categoryStyle[category].color }}
      dangerouslySetInnerHTML={{ __html: categorySvg(category) }}
    />
  );
}
