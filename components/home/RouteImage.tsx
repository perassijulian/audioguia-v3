import Image from "next/image";
import { VIEW } from "@/lib/map/route-drawing";
import type { RouteDrawing } from "@/lib/map/route-drawing";

interface RouteImageProps {
  drawing: RouteDrawing;
  /** The city behind the walk. Without one, a plain color. */
  background: string | null;
  loading: "eager" | "lazy";
}

// Decorative: the text next to it says the same.
export function RouteImage({
  drawing: { path, stops },
  background,
  loading,
}: RouteImageProps) {
  return (
    <div className="relative overflow-hidden rounded-base bg-(--map-empty)">
      {/* It is already as small as it gets, so nothing has to resize it. */}
      {background && <Image src={background} alt="" fill unoptimized loading={loading} />}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="relative block w-full"
      >
        <path d={path} strokeWidth={8} className="stroke-surface" />
        <path d={path} strokeWidth={4} className="stroke-channel" />
        {stops.map(({ x, y }, i) => (
          <circle key={i} cx={x} cy={y} r={5.5} strokeWidth={3} className="fill-surface stroke-channel" />
        ))}
      </svg>
    </div>
  );
}
