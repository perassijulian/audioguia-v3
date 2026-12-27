import { HomeTours } from "@/components/home/HomeTours";
import type { HomeTour } from "@/components/home/HomeTours";
import { tourFacts } from "@/lib/content/labels";
import type { Tour } from "@/lib/content/schema";
import { listVisibleTours } from "@/lib/content/visibility";

export default async function Home() {
  const tours = await listVisibleTours();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl leading-tight font-bold">Historias a pie</h1>
        <p className="text-lg">
          Audioguía para caminar: al llegar a cada punto, suena su historia.
        </p>
      </div>

      {tours.length === 0 ? (
        <p className="text-lg">Todavía no hay recorridos publicados.</p>
      ) : (
        <HomeTours tours={tours.map(toHomeTour)} />
      )}
    </main>
  );
}

// Only what the page shows: the scripts and the sources stay in the server.
function toHomeTour(tour: Tour): HomeTour {
  const { slug, title, description, city, country, image, points } = tour;
  const start = points.length > 0 ? { lat: points[0].lat, lng: points[0].lng } : null;
  return {
    slug,
    title,
    description,
    city,
    country,
    start,
    facts: tourFacts(tour),
    image: image && { src: image.src, alt: image.alt },
  };
}
