import Image from "next/image";
import Link from "next/link";
import { TourMap } from "@/components/map/TourMap";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { tourFacts } from "@/lib/content/labels";
import type { Tour } from "@/lib/content/schema";
import { listVisibleTours } from "@/lib/content/visibility";

const tourHref = (slug: string) => `/recorridos/${slug}`;

export default async function Home() {
  const tours = await listVisibleTours();
  const [featured, ...others] = tours;
  const tourStarts = tours.flatMap(({ slug, title, points }, i) =>
    points.slice(0, 1).map(({ lat, lng }) => ({
      id: slug,
      number: i + 1,
      title,
      lat,
      lng,
      href: tourHref(slug),
    })),
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl leading-tight font-bold">Ushuaia a pie</h1>
        <p className="text-lg">
          Audioguía para caminar la ciudad: al llegar a cada punto, suena su historia.
        </p>
      </div>

      {tours.length === 0 && <p className="text-lg">Todavía no hay recorridos publicados.</p>}

      {featured && <FeaturedTour tour={featured} />}

      {others.length > 0 && (
        <section aria-labelledby="otros" className="flex flex-col gap-3">
          <h2 id="otros" className="text-2xl font-bold">
            Más recorridos
          </h2>
          <ol start={2} className="flex flex-col gap-3">
            {others.map((tour, i) => (
              <TourItem key={tour.slug} tour={tour} number={i + 2} />
            ))}
          </ol>
        </section>
      )}

      {tourStarts.length > 0 && (
        <section aria-labelledby="mapa" className="flex flex-col gap-3">
          <h2 id="mapa" className="text-2xl font-bold">
            En el mapa
          </h2>
          <TourMap label="Mapa con el inicio de cada recorrido" markers={tourStarts} path={[]} />
        </section>
      )}
    </main>
  );
}

function FeaturedTour({ tour }: { tour: Tour }) {
  const { slug, title, description, image } = tour;
  // Without a photo, the color takes its place.
  const look = image ? "border border-line bg-surface" : "bg-channel text-surface";

  return (
    <article className={`relative overflow-hidden rounded-base ${look}`}>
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
        <NumberBadge number={1} />
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="text-2xl leading-9 font-bold">
            <TourLink slug={slug} title={title} />
          </h2>
          <p className={`font-medium ${image ? "text-muted" : ""}`}>{tourFacts(tour)}</p>
          <p className="text-lg">{description}</p>
        </div>
      </div>
    </article>
  );
}

function TourItem({ tour, number }: { tour: Tour; number: number }) {
  const { slug, title, image } = tour;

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
        <p className="font-medium text-muted">{tourFacts(tour)}</p>
      </div>
    </li>
  );
}

// Its area covers the whole card, so each tour has a single link outside the map.
function TourLink({ slug, title }: Pick<Tour, "slug" | "title">) {
  return (
    <Link
      href={tourHref(slug)}
      className="underline underline-offset-4 after:absolute after:inset-0"
    >
      {title}
    </Link>
  );
}
