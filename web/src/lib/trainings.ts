import type { Frame } from "../components/WorldMap";

/** What differs between the trainings on screen. The content itself comes from knowledge/<name>-training.json. */
export interface TrainingInfo {
  path: string;
  title: string;
  /** Kind of quiz answer in the statistics, and "the pole training" in messages. */
  noun: string;
  /** "Where is this pole from?" and "Click a pole to open its card." */
  ask: { this: string; are?: boolean; one: string };
  /** What the picture in a question shows. */
  alt: string;
  /** Who made the video: "Watch his video first." */
  by: { name: string; their: "his" | "their" };
  credit: string;
  /** Something to know before pressing play. */
  note?: string;
  size: { video: string; pictures: string };
  countries: string;
  /** One line for the lists of trainings. */
  short: string;
  /** Cards that show off the drawings next to that line. */
  show: string[];
  /** Kind of drawing for the row of stops, see StopArt. */
  art: "post" | "pole" | "sign" | "road" | "car";
  /** The memory tricks are ours instead of from the video. */
  ownTricks?: boolean;
  /** Reference map shown on the cards without a country. */
  map: { id: string; label: string; intro?: Frame; outro: { group?: string; frame?: Frame } };
}

export const TRAININGS = {
  bollards: {
    path: "/bollards",
    title: "Bollard basic training",
    noun: "bollard",
    ask: { this: "this bollard", one: "a bollard" },
    alt: "A bollard beside the road",
    by: { name: "zi8gzag", their: "his" },
    credit: "Everything in this training comes from this one video: every tip, every memory trick and every picture.",
    size: { video: "150 MB", pictures: "2 MB" },
    countries: "Each has its own card with pictures, what to look for and how to remember it.",
    short: "The posts beside the road in 32 countries.",
    show: ["ecuador", "japan", "poland", "czechia-slovakia", "italy", "france", "iceland"],
    art: "post",
    map: { id: "bollard-frequency", label: "How likely bollards are per country", outro: { group: "sometimes" } },
  },
  poles: {
    path: "/poles",
    title: "Utility pole basic training",
    noun: "pole",
    ask: { this: "this pole", one: "a pole" },
    alt: "A utility pole beside the road",
    by: { name: "zi8gzag", their: "his" },
    credit: "The tips and the pictures come from this one video, and the places from the document he made for it.",
    size: { video: "400 MB", pictures: "5 MB" },
    countries: "Each has its own card with pictures and what to look for. Australia also gets a card for every state with its own pole.",
    short: "The poles of 44 countries outside Europe, and of the Australian states.",
    show: ["brazil", "peru", "taiwan", "turkey", "senegal", "south-australia", "victoria"],
    art: "pole",
    ownTricks: true,
    map: { id: "poles", label: "What poles are mostly made of, per country", outro: { frame: "europe" } },
  },
  "poles-europe": {
    path: "/poles-europe",
    title: "European pole training",
    noun: "pole",
    ask: { this: "this pole", one: "a pole" },
    alt: "A utility pole beside the road",
    by: { name: "zi8gzag", their: "his" },
    credit: "The tips and the pictures come from this one video. It is the first part of his pole guide; the rest of the world is in the other pole training.",
    size: { video: "210 MB", pictures: "3 MB" },
    countries: "Each has its own card with pictures and what to look for. The Nordics share one.",
    short: "The poles of 28 European countries, where concrete rules.",
    show: ["united-kingdom", "france", "czechia", "hungary", "latvia", "italy", "greece"],
    art: "pole",
    ownTricks: true,
    map: { id: "poles", label: "What poles are mostly made of, per country", intro: "europe", outro: { frame: "world" } },
  },
  crossings: {
    path: "/crossings",
    title: "Pedestrian crossing sign training",
    noun: "crossing sign",
    ask: { this: "this crossing sign", one: "a sign" },
    alt: "A pedestrian crossing sign",
    by: { name: "Harrier", their: "their" },
    credit: "The tips and the pictures come from this one video. Most of the sign drawings in it were collected by GeoHints.",
    size: { video: "55 MB", pictures: "1 MB" },
    countries: "Each has its own card with the sign, what to look for and what it gets mixed up with.",
    short: "The blue signs of Europe: count the stripes, then look at the person.",
    show: ["iceland", "poland", "spain-andorra", "switzerland", "ireland", "portugal", "austria"],
    art: "sign",
    ownTricks: true,
    map: { id: "pedestrian-signs", label: "Pedestrian crossing signs in Europe", intro: "europe", outro: { frame: "europe" } },
  },
  lines: {
    path: "/lines",
    title: "Road line training",
    noun: "road lines",
    ask: { this: "these road lines", are: true, one: "a road" },
    alt: "Lines on a road",
    by: { name: "Lennli", their: "their" },
    credit: "The tips and the pictures come from this one video.",
    note: "Lennli speaks German. YouTube can show translated subtitles: turn them on, then choose your language under Auto-translate. The cards here are in English, and GeoPeter's video covers the same subject in English.",
    size: { video: "140 MB", pictures: "2 MB" },
    countries: "Each card shows the lines, where they are and what they rule out.",
    short: "Yellow or white, in the middle or at the edge.",
    show: ["north-america", "uruguay", "southern-africa", "norway", "ireland", "philippines", "malaysia"],
    art: "road",
    ownTricks: true,
    map: { id: "road-lines", label: "Colours of road lines per country", outro: {} },
  },
  plates: {
    path: "/plates",
    title: "License plate training",
    noun: "license plate",
    ask: { this: "this license plate", one: "a car" },
    alt: "A car with a blurred license plate",
    by: { name: "zi8gzag", their: "his" },
    credit: "The tips and the pictures come from this one video on his second channel.",
    size: { video: "1.4 GB", pictures: "2 MB" },
    countries: "Each has its own card. It's a long one, so take it in parts: the row of cars below remembers where you were.",
    short: "Length, colour and strips, for the whole world, even through the blur.",
    show: ["colombia", "argentina", "italy", "norway", "bhutan", "malaysia", "japan"],
    art: "car",
    ownTricks: true,
    map: { id: "plate-length", label: "Length of license plates per country", outro: {} },
  },
} satisfies Record<string, TrainingInfo>;

export type TrainingId = keyof typeof TRAININGS;
export const TRAINING_IDS = Object.keys(TRAININGS) as TrainingId[];
export const trainingInfo = (id: string): TrainingInfo => TRAININGS[id as TrainingId];

export const whereFrom = ({ ask }: TrainingInfo) => `Where ${ask.are ? "are" : "is"} ${ask.this} from?`;

const seenKey = (id: string) => `gt-${id}-seen`;
/** The cards that were opened before, on this device. */
export const readSeen = (id: string): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(seenKey(id)) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};
export const writeSeen = (id: string, seen: string[]) => localStorage.setItem(seenKey(id), JSON.stringify(seen));

/** Trainings that belong to a reference map, by its id or its category. */
export const TRAININGS_FOR: Record<string, { id: TrainingId; text: string }[]> = {
  bollards: [{ id: "bollards", text: "Learn them one by one in the bollard basic training" }],
  poles: [
    { id: "poles-europe", text: "Learn the European ones in the European pole training" },
    { id: "poles", text: "Learn the rest of the world in the utility pole basic training" },
  ],
  plates: [{ id: "plates", text: "Learn them country by country in the license plate training" }],
  "pedestrian-signs": [{ id: "crossings", text: "Learn them country by country in the crossing sign training" }],
  road_lines: [{ id: "lines", text: "Learn them country by country in the road line training" }],
};
