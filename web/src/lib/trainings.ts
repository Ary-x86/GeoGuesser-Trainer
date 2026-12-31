import type { Frame } from "../components/WorldMap";

/** What differs between the trainings on screen. The content itself comes from knowledge/<name>-training.json. */
export interface TrainingInfo {
  path: string;
  title: string;
  /** "Where is this … from?" */
  noun: string;
  alt: string;
  credit: string;
  size: { video: string; pictures: string };
  countries: string;
  /** The memory tricks are ours instead of from the video. */
  ownTricks?: boolean;
  /** Reference map shown on the cards without a country. */
  map: { id: string; label: string; outro: { group?: string; frame?: Frame } };
}

export const TRAININGS = {
  bollards: {
    path: "/bollards",
    title: "Bollard basic training",
    noun: "bollard",
    alt: "A bollard beside the road",
    credit: "Everything in this training comes from this one video: every tip, every memory trick and every picture.",
    size: { video: "150 MB", pictures: "2 MB" },
    countries: "Each has its own card with pictures, what to look for and how to remember it.",
    map: { id: "bollard-frequency", label: "How likely bollards are per country", outro: { group: "sometimes" } },
  },
  poles: {
    path: "/poles",
    title: "Utility pole basic training",
    noun: "pole",
    alt: "A utility pole beside the road",
    credit: "The tips and the pictures come from this one video, and the places from the document he made for it.",
    size: { video: "400 MB", pictures: "5 MB" },
    countries: "Each has its own card with pictures and what to look for. Australia also gets a card for every state with its own pole.",
    ownTricks: true,
    map: { id: "poles", label: "What poles are mostly made of, per country", outro: { frame: "europe" } },
  },
} satisfies Record<string, TrainingInfo>;

export type TrainingId = keyof typeof TRAININGS;
export const trainingInfo = (id: string): TrainingInfo => TRAININGS[id as TrainingId];
