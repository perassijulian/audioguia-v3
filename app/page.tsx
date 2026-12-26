import Link from "next/link";
import { TourMap } from "@/components/map/TourMap";
import { MountainHeader } from "@/components/tour/MountainHeader";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { formatDistance, formatDuration, formatPointCount } from "@/lib/content/labels";
import { routeDistanceM, tourDurationS } from "@/lib/content/route-stats";
import { listVisibleTours } from "@/lib/content/visibility";

const tourHref = (slug: string) => `/recorridos/${slug}`;

export default async function Home() {
  const tours = await listVisibleTours();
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
    <>
      <MountainHeader>
        <h1 className="font-display text-5xl leading-none font-bold">Ushuaia a pie</h1>
        <p className="text-lg">
          Audioguía para caminar la ciudad: al llegar a cada punto, suena su historia.
        </p>
      </MountainHeader>

      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-2 pb-8">
        {tours.length === 0 ? (
          <p className="text-lg">Todavía no hay recorridos publicados.</p>
        ) : (
          <>
            <TourMap label="Mapa con el inicio de cada recorrido" markers={tourStarts} />
            <section aria-labelledby="recorridos" className="flex flex-col gap-3">
              <h2 id="recorridos" className="font-display text-3xl font-semibold">
                Recorridos
              </h2>
              <ol className="flex flex-col gap-3">
                {tours.map(({ slug, title, description, points, audio }, i) => (
                  <li
                    key={slug}
                    className="relative flex gap-3 rounded-xl border-2 border-channel bg-surface p-4"
                  >
                    <NumberBadge number={i + 1} />
                    <div className="flex min-w-0 flex-col gap-2">
                      <h3 className="font-display text-2xl leading-tight font-semibold">
                        <Link
                          href={tourHref(slug)}
                          className="underline decoration-beacon decoration-2 underline-offset-4 after:absolute after:inset-0"
                        >
                          {title}
                        </Link>
                      </h3>
                      <p className="text-lg">{description}</p>
                      <p className="font-medium text-muted">
                        {[
                          formatPointCount(points.length),
                          formatDistance(routeDistanceM(points)),
                          formatDuration(tourDurationS({ points, audio })),
                        ].join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}
      </main>
    </>
  );
}
