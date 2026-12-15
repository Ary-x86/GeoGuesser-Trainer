import clsx from "clsx";
import { Camera } from "lucide-react";
import type { ClueKind } from "../lib/types";

export const META_EXPLAINER =
  "Coverage meta: this clue depends on how Google captured the place (the car, its camera generation, blur, antenna or recording date), not on the place itself. It works in GeoGuessr but not in the real world, and it can change when Google re-drives a country.";

/** Small marker for clues that depend on Google's camera car rather than the place. */
export function MetaBadge({ className }: { className?: string }) {
  return (
    <span
      title={META_EXPLAINER}
      className={clsx("inline-flex items-center gap-1 rounded-full border border-twilight/60 bg-twilight/15 px-1.5 py-px align-middle text-[10.5px] font-medium text-[#b9b0f2]", className)}
    >
      <Camera size={10} aria-hidden /> coverage meta
    </span>
  );
}

export function KindBadge({ kind, className }: { kind?: ClueKind; className?: string }) {
  return kind === "meta" ? <MetaBadge className={className} /> : null;
}

/** Drop meta items when the player has hidden them. */
export function byKind<T extends { kind?: ClueKind }>(items: T[], hideMeta: boolean) {
  return hideMeta ? items.filter((i) => i.kind !== "meta") : items;
}
