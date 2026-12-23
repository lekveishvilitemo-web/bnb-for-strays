"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { Place } from "@/lib/map";

type State =
  | { status: "idle" | "loading" | "short" | "busy" | "error" }
  | { status: "done"; places: Place[] };

export function PlaceSearch({ onChoose }: { onChoose: (place: Place) => void }) {
  const t = useTranslations("Map");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });

  // Runs only on submit. The free search service forbids search-as-you-type.
  async function search() {
    const q = query.trim();
    if (q.length < 2) return setState({ status: "short" });
    setState({ status: "loading" });
    try {
      const response = await fetch(`/api/places?${new URLSearchParams({ q, locale })}`);
      if (response.status === 429) return setState({ status: "busy" });
      if (!response.ok) throw new Error();
      setState({ status: "done", places: await response.json() });
    } catch {
      setState({ status: "error" });
    }
  }

  const message = {
    idle: "",
    loading: t("searching"),
    short: t("searchShort"),
    busy: t("searchBusy"),
    error: t("searchError"),
    done: state.status === "done" && state.places.length === 0 ? t("searchEmpty") : "",
  }[state.status];

  return (
    <div className="relative w-full md:max-w-sm">
      <div role="search" className="flex gap-2">
        <input
          type="search"
          value={query}
          maxLength={100}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (state.status !== "loading") void search();
          }}
          aria-label={t("searchLabel")}
          placeholder={t("searchPlaceholder")}
          className="min-w-0 flex-1 rounded-full border border-line bg-paper px-5 py-2.5 placeholder:text-soft"
        />
        <button
          type="button"
          onClick={() => void search()}
          disabled={state.status === "loading"}
          className="rounded-full bg-forest px-5 py-2.5 font-medium text-white hover:bg-forest-dark disabled:opacity-60"
        >
          {t("searchButton")}
        </button>
      </div>
      <p role="status" className={message ? "mt-2 px-2 text-sm text-soft" : "sr-only"}>
        {message}
      </p>
      {state.status === "done" && state.places.length > 0 && (
        <ul
          aria-label={t("searchResults")}
          className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-paper shadow-lg"
        >
          {state.places.map((place) => (
            <li key={place.id} className="border-b border-line last:border-0">
              <button
                type="button"
                onClick={() => {
                  onChoose(place);
                  setState({ status: "idle" });
                }}
                className="w-full px-5 py-3 text-left text-sm hover:bg-mint"
              >
                {place.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
