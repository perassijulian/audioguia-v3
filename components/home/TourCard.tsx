import Image from "next/image";
import Link from "next/link";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { placeName } from "@/lib/home/tour-groups";
import type { HomeTour } from "./HomeTours";

interface TourCardProps {
  tour: HomeTour & { number: number };
  isFeatured: boolean;
  showsPlace: boolean;
}

export function TourCard({ tour, isFeatured, showsPlace }: TourCardProps) {
  const place = showsPlace ? placeName(tour) : null;
  const Card = isFeatured ? FeaturedTour : TourItem;
  return <Card tour={tour} place={place} />;
}

interface CardProps {
  tour: TourCardProps["tour"];
  place: string | null;
}

function FeaturedTour({ tour, place }: CardProps) {
  const { slug, title, description, facts, image, number } = tour;
  // Without a photo, the color takes its place.
  const look = image ? "border border-line bg-surface" : "bg-channel text-surface";
  const secondary = `font-medium ${image ? "text-muted" : ""}`;

  return (
    <li className={`relative overflow-hidden rounded-base ${look}`}>
      {image && (
        <div className="relative aspect-4/3">
          <Image
            src={`/${image.src}`}
            alt={image.alt}
            fill
            preload
            sizes="(max-width: 36rem) 100vw, 36rem"
            className="object-cover"
          />
        </div>
      )}
      <div className="flex gap-3 p-4">
        <NumberBadge number={number} />
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-2xl leading-9 font-bold">
            <TourLink slug={slug} title={title} />
          </h3>
          {place && <p className={secondary}>{place}</p>}
          <p className={secondary}>{facts}</p>
          <p className="text-lg">{description}</p>
        </div>
      </div>
    </li>
  );
}

function TourItem({ tour, place }: CardProps) {
  const { slug, title, facts, image, number } = tour;

  return (
    <li className="relative flex gap-3 rounded-base border border-line bg-surface p-3">
      {image && (
        <Image
          src={`/${image.src}`}
          alt={image.alt}
          width={120}
          height={80}
          className="size-20 shrink-0 rounded-base object-cover"
        />
      )}
      <NumberBadge number={number} />
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="text-xl leading-9 font-semibold">
          <TourLink slug={slug} title={title} />
        </h3>
        {place && <p className="font-medium text-muted">{place}</p>}
        <p className="font-medium text-muted">{facts}</p>
      </div>
    </li>
  );
}

// Its area covers the whole card, so each tour has a single link outside the map.
function TourLink({ slug, title }: Pick<HomeTour, "slug" | "title">) {
  return (
    <Link
      href={`/recorridos/${slug}`}
      className="underline underline-offset-4 after:absolute after:inset-0"
    >
      {title}
    </Link>
  );
}
