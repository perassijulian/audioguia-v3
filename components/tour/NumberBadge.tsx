import type { PointStage } from "@/lib/session/point-status";

// The map draws the same number outside React, and changes its `data-stage` by hand.
export const NUMBER_BADGE =
  "flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-surface bg-channel text-lg font-bold text-surface " +
  "data-[stage=current]:bg-beacon " +
  "data-[stage=heard]:border-line data-[stage=heard]:bg-surface data-[stage=heard]:text-muted";

interface NumberBadgeProps {
  number: number;
  stage?: PointStage;
}

export function NumberBadge({ number, stage = "pending" }: NumberBadgeProps) {
  return (
    <span aria-hidden="true" data-stage={stage} className={NUMBER_BADGE}>
      {number}
    </span>
  );
}
