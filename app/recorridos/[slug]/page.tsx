import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TourMap } from "@/components/map/TourMap";
import { MountainHeader } from "@/components/tour/MountainHeader";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { Sources } from "@/components/tour/Sources";
import { claimEntries, TOUR_SUBJECT } from "@/lib/content/claims";
import { aiNotice, formatDistance, formatDuration } from "@/lib/content/labels";
import { routeDistanceM, tourDurationS, WALKING_SPEED_KMH } from "@/lib/content/route-stats";
import type { Tour } from "@/lib/content/schema";
import { listVisibleTours } from "@/lib/content/visibility";

export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const tours = await listVisibleTours();
  return tours.map(({ slug }) => ({ slug }));
}

async function findVisibleTour(slug: string): Promise<Tour> {
  const tour = (await listVisibleTours()).find((visible) => visible.slug === slug);
  if (!tour) notFound();
  return tour;
}

export async function generateMetadata({
  params,
}: PageProps<"/recorridos/[slug]">): Promise<Metadata> {
  const { title, description } = await findVisibleTour((await params).slug);
  return { title: `${title} | Audioguía`, description };
}

export default async function TourPage({ params }: PageProps<"/recorridos/[slug]">) {
  const { slug, title, description, image, points, audio, claims } = await findVisibleTour(
    (await params).slug,
  );

  const stats = [
    { name: "Puntos", value: points.length },
    { name: "Distancia", value: formatDistance(routeDistanceM(points)) },
    { name: "Duración", value: formatDuration(tourDurationS({ points, audio })) },
  ];

  return (
    <>
      <MountainHeader>
        <Link href="/" className="flex min-h-12 items-center self-start text-lg underline">
          Todos los recorridos
        </Link>
        <h1 className="font-display text-4xl leading-none font-bold">{title}</h1>
        <p className="text-lg">{description}</p>
      </MountainHeader>

      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-2">
        {image && (
          <figure className="flex flex-col gap-1">
            <div className="relative aspect-3/2 overflow-hidden rounded-xl">
              <Image
                src={`/${image.src}`}
                alt={image.alt}
                fill
                sizes="(max-width: 36rem) 100vw, 36rem"
                className="object-cover"
              />
            </div>
            <figcaption className="text-muted">
              Imagen: {image.credit}. Licencia: {image.license}.
            </figcaption>
          </figure>
        )}

        <div className="flex flex-col gap-2">
          <dl className="grid grid-cols-3 divide-x-2 divide-line rounded-xl border-2 border-channel bg-surface py-3 text-center">
            {stats.map(({ name, value }) => (
              <div key={name} className="flex flex-col-reverse px-1">
                <dt className="text-muted">{name}</dt>
                <dd className="font-display text-3xl leading-tight font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted">
            Valores aproximados: distancia en línea recta entre puntos, y los audios más la
            caminata a {WALKING_SPEED_KMH.toLocaleString("es-AR")} km/h.
          </p>
        </div>

        <p className="border-l-8 border-beacon bg-surface p-3 text-lg">{aiNotice(audio)}</p>

        <Sources title="Fuentes del recorrido" entries={claimEntries(claims, TOUR_SUBJECT)} />

        <TourMap label="Mapa con los puntos del recorrido" markers={points.map(toMarker)} showPath />

        <section aria-labelledby="puntos" className="flex flex-col gap-3">
          <h2 id="puntos" className="font-display text-3xl font-semibold">
            Puntos
          </h2>
          <ol className="flex flex-col">
            {points.map((point, i) => (
              <li key={point.id} className="group flex gap-3">
                <div aria-hidden="true" className="flex flex-col items-center">
                  <NumberBadge number={i + 1} />
                  <span className="w-1 grow bg-channel group-last:hidden" />
                </div>
                <div className="flex min-w-0 flex-col gap-1 pb-6">
                  <h3 className="font-display text-2xl leading-9 font-semibold">{point.title}</h3>
                  <p className="text-lg">{point.summary}</p>
                  <Sources title="Fuentes" entries={claimEntries(claims, point.id)} />
                </div>
              </li>
            ))}
          </ol>
        </section>

        <div className="sticky bottom-0 -mx-4 border-t-2 border-line bg-background p-4">
          <Link
            href={`/recorridos/${slug}/en-vivo`}
            className="flex min-h-16 items-center justify-center rounded-xl bg-beacon px-4 text-xl font-bold text-white"
          >
            Hacer el recorrido
          </Link>
        </div>
      </main>
    </>
  );
}

function toMarker({ id, title, lat, lng }: Tour["points"][number], i: number) {
  return { id, number: i + 1, title, lat, lng };
}
