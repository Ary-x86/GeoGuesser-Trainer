import clsx from "clsx";
import { MiniCar } from "./MiniCar";
import { MiniPole } from "./MiniPole";
import { MiniPost } from "./MiniPost";
import { MiniRoad } from "./MiniRoad";
import { MiniSign } from "./MiniSign";
import type { TrainingInfo } from "../lib/trainings";

const ART = {
  post: { Draw: MiniPost, width: "w-[26px]" },
  pole: { Draw: MiniPole, width: "w-[32px]" },
  sign: { Draw: MiniSign, width: "w-[36px]" },
  road: { Draw: MiniRoad, width: "w-[36px]" },
  car: { Draw: MiniCar, width: "w-[46px]" },
};

/** The small drawing of one card, in the style of its training. */
export function StopArt({ art, id, className }: { art: TrainingInfo["art"]; id: string; className?: string }) {
  const { Draw, width } = ART[art];
  return <Draw id={id} className={clsx("h-[72px]", width, className)} />;
}
