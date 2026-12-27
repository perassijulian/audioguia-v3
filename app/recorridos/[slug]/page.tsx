import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TourMap } from "@/components/map/TourMap";
import { AboutTour } from "@/components/tour/AboutTour";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { ButtonLink } from "@/components/ui/Button";
import { audioDurationLabel, tourFacts } from "@/lib/content/labels";
import type { Tour } from "@/lib/content/schema";
import { listVisibleTours } from "@/lib/content/visibility";
import { pathLines } from "@/lib/content/walking-route";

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
  const { slug, title, description, image, points, audio, route, claims } =
    await findVisibleTour((await params).slug);

  return (
    <>
      <header className="mx-auto w-full max-w-xl px-4 py-1">
        <Link href="/" className="inline-flex min-h-12 items-center text-lg underline">
          Todos los recorridos
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4">
        {image && (
          <figure className="-mx-4 flex flex-col gap-1">
            <div className="relative aspect-3/2">
              <Image
                src={`/${image.src}`}
                alt={image.alt}
                fill
                preload
                sizes="(max-width: 36rem) 100vw, 36rem"
                className="object-cover"
              />
            </div>
            <figcaption className="px-4 wrap-anywhere text-muted">
              Imagen: {image.credit}. Licencia: {image.license}.
            </figcaption>
          </figure>
        )}

        <div className="flex flex-col gap-2">
          <h1 className="text-3xl leading-tight font-bold">{title}</h1>
          <p className="text-lg font-medium text-muted">{tourFacts({ points, audio, route })}</p>
          <p className="text-lg">{description}</p>
        </div>

        <TourMap
          label="Mapa con los puntos del recorrido"
          markers={points.map(toMarker)}
          path={pathLines({ points, route })}
        />

        <section aria-labelledby="puntos" className="flex flex-col gap-3">
          <h2 id="puntos" className="text-2xl font-bold">
            Puntos
          </h2>
          <ol className="flex flex-col">
            {points.map((point, i) => {
              const duration = audioDurationLabel(audio, point.id);
              return (
                <li key={point.id} className="group flex gap-3">
                  <div aria-hidden="true" className="flex flex-col items-center">
                    <NumberBadge number={i + 1} />
                    <span className="w-px grow bg-line group-last:hidden" />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1 pb-6 group-last:pb-0">
                    <h3 className="text-xl leading-9 font-semibold">{point.title}</h3>
                    <p className="text-lg">{point.summary}</p>
                    {duration && <p className="font-medium text-muted">{duration}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <AboutTour audio={audio} claims={claims} points={points} route={route} />

        <div className="sticky bottom-0 -mx-4 border-t border-line bg-background p-4">
          <ButtonLink
            variant="primary"
            href={`/recorridos/${slug}/en-vivo`}
            className="w-full"
          >
            Hacer el recorrido
          </ButtonLink>
        </div>
      </main>
    </>
  );
}

function toMarker({ id, title, lat, lng }: Tour["points"][number], i: number) {
  return { id, number: i + 1, title, lat, lng };
}
