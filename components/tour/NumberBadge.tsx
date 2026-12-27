import type { PointStage } from "@/lib/session/point-status";

const BADGE =
  "flex shrink-0 items-center justify-center rounded-full border-2 border-surface bg-channel font-bold text-surface " +
  "data-[stage=current]:bg-beacon " +
  "data-[stage=heard]:border-line data-[stage=heard]:bg-surface data-[stage=heard]:text-muted ";
// The map draws the same number outside React, and changes its `data-stage` by hand.
export const NUMBER_BADGE = `${BADGE}size-9 text-lg`;
const SMALL_NUMBER_BADGE = `${BADGE}size-7 text-sm`;

interface NumberBadgeProps {
  number: number;
  stage?: PointStage;
  isSmall?: boolean;
}

export function NumberBadge({ number, stage = "pending", isSmall = false }: NumberBadgeProps) {
  return (
    <span
      aria-hidden="true"
      data-stage={stage}
      className={isSmall ? SMALL_NUMBER_BADGE : NUMBER_BADGE}
    >
      {number}
    </span>
  );
}
