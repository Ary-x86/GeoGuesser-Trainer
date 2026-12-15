import { useEffect, useState } from "react";
import { api } from "./api";

export interface CountryName {
  code: string;
  name: string;
  flag: string;
  continent: string;
}

let cache: Promise<Map<string, CountryName>> | null = null;

/** code → name/flag for every country in the world list (cached for the session). */
export function loadCountryIndex() {
  if (!cache)
    cache = api
      .countries()
      .then((r) => new Map(r.world.map((w) => [w.code, w])))
      .catch((e) => {
        cache = null;
        throw e;
      });
  return cache;
}

export function useCountryIndex() {
  const [idx, setIdx] = useState<Map<string, CountryName>>(new Map());
  useEffect(() => {
    loadCountryIndex().then(setIdx).catch(() => {});
  }, []);
  return idx;
}

/** "US-OH" → "Ohio (United States)" when the shape name is known. */
export function placeName(idx: Map<string, CountryName>, code: string, shapeName?: string) {
  if (code.length > 2) {
    const parent = idx.get(code.slice(0, 2));
    return `${shapeName || code}${parent ? `, ${parent.name}` : ""}`;
  }
  return idx.get(code)?.name || shapeName || code;
}
