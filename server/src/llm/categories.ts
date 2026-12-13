/** Clue categories shared by the knowledge base, the LLM schema and the UI. */
export const CATEGORIES = [
  { id: "sun", label: "Sun & shadows", hint: "Sun position vs. camera heading, shadow direction, hemisphere" },
  { id: "driving", label: "Driving side", hint: "Which side traffic, parked cars and the Google car drive on" },
  { id: "script", label: "Language & script", hint: "Alphabet, diacritics, words, place names, domains, phone codes" },
  { id: "signs", label: "Road signs", hint: "Sign shapes, colours, fonts, borders, backs of signs, stop signs" },
  { id: "road_lines", label: "Road markings", hint: "Centre and edge line colours, dash lengths, patterns" },
  { id: "bollards", label: "Bollards", hint: "Roadside delineator posts: shape, colour, reflector" },
  { id: "plates", label: "License plates", hint: "Plate shape, colour, strips, front/back differences" },
  { id: "poles", label: "Utility poles", hint: "Material, holes, stripes, crossarms, insulators, top shape" },
  { id: "car", label: "Google car & camera", hint: "Car colour, roof rack, antenna, snorkel, blur, camera generation, follow cars" },
  { id: "vegetation", label: "Vegetation", hint: "Trees, crops, grass, palms, forests, flowers" },
  { id: "terrain", label: "Terrain & soil", hint: "Soil colour, rock, mountains, flatness, coastline" },
  { id: "architecture", label: "Architecture", hint: "Building materials, roofs, walls, windows, fences, water tanks" },
  { id: "infrastructure", label: "Road infrastructure", hint: "Guardrails, curbs, road surface, chevrons, lamps, crossings" },
  { id: "vehicles", label: "Vehicles & traffic", hint: "Car models, taxis, tuk-tuks, motorbikes, buses" },
  { id: "people", label: "People & culture", hint: "Clothing, flags, religion, shops, brands" },
  { id: "landmarks", label: "Landmarks", hint: "Named places, famous buildings, unique features" },
  { id: "climate", label: "Climate & season", hint: "Sky, haze, snow, dryness, season of capture" },
  { id: "other", label: "Other", hint: "Anything else that helps" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as string[];

export function normalizeCategory(raw: unknown): CategoryId {
  const s = String(raw || "").toLowerCase().replace(/[^a-z_]/g, "_");
  if (CATEGORY_IDS.includes(s)) return s as CategoryId;
  const map: Record<string, CategoryId> = {
    sun_direction: "sun", shadows: "sun", hemisphere: "sun",
    driving_side: "driving", traffic: "vehicles",
    language: "script", language_script: "script", text: "script", alphabet: "script",
    signage: "signs", sign: "signs", road_signs: "signs",
    road_markings: "road_lines", markings: "road_lines", lines: "road_lines",
    bollard: "bollards", delineators: "bollards",
    license_plates: "plates", license_plate: "plates", number_plates: "plates",
    utility_poles: "poles", pole: "poles",
    google_car: "car", camera: "car", camera_generation: "car", coverage: "car", coverage_artifacts: "car",
    trees: "vegetation", flora: "vegetation", crops: "vegetation",
    soil: "terrain", landscape: "terrain", geography: "terrain", topography: "terrain",
    buildings: "architecture", houses: "architecture",
    road: "infrastructure", road_surface: "infrastructure", guardrails: "infrastructure", street_furniture: "infrastructure",
    cars: "vehicles", vehicle: "vehicles",
    culture: "people", clothing: "people", flags: "people", businesses: "people",
    landmark: "landmarks",
    weather: "climate", season: "climate", sky: "climate",
  };
  return map[s] || "other";
}
