import Link from "next/link";
import type { HomeTour } from "./HomeTours";
import { RouteImage } from "./RouteImage";

export function TourCard({ tour }: { tour: HomeTour }) {
  const { slug, title, facts, description, drawing, background } = tour;

  return (
    <li className="relative flex flex-col gap-2.5">
      <RouteImage drawing={drawing} background={background} />
      <div className="flex flex-col gap-0.5">
        <h3 className="text-xl leading-tight font-bold">
          {/* Its area covers the whole tour, so there is a single link. */}
          <Link href={`/recorridos/${slug}`} className="after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        <p className="text-[0.9375rem] leading-5 font-semibold text-muted">{facts}</p>
        <p className="line-clamp-2 leading-snug">{description}</p>
      </div>
    </li>
  );
}
