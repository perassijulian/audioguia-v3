import { HomeTours } from "@/components/home/HomeTours";
import type { HomeTour } from "@/components/home/HomeTours";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { tourFacts } from "@/lib/content/labels";
import { currentMapImage, mapImagePath, walkOf } from "@/lib/content/map-image";
import type { Tour } from "@/lib/content/schema";
import { listVisibleTours } from "@/lib/content/visibility";
import { routeDrawing } from "@/lib/map/route-drawing";

export default async function Home() {
  const tours = await listVisibleTours();

  return (
    <main className="flex-1 bg-surface">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3 pt-7 pb-9">
        <div className="flex flex-col gap-1 px-4">
          <h1 className="text-3xl font-extrabold tracking-tight">Historias a pie</h1>
          <p className="leading-snug text-muted">Al llegar a cada punto, suena su historia.</p>
        </div>

        {tours.length === 0 ? (
          <p className="px-4 pt-2 text-lg">Todavía no hay recorridos publicados.</p>
        ) : (
          <>
            <HomeTours tours={tours.map(toHomeTour)} />
            <p className="px-4 pt-6 text-sm text-muted">
              Mapas: <ExternalLink href="https://openfreemap.org">OpenFreeMap</ExternalLink>{" "}
              <ExternalLink href="https://openmaptiles.org/">©&nbsp;OpenMapTiles</ExternalLink>{" "}
              <ExternalLink href="https://www.openstreetmap.org/copyright">
                ©&nbsp;OpenStreetMap
              </ExternalLink>
            </p>
          </>
        )}
      </div>
    </main>
  );
}

// Only what the page shows: the scripts and the sources stay in the server.
function toHomeTour(tour: Tour): HomeTour {
  const { slug, title, description, city, country, points } = tour;
  const start = points.length > 0 ? { lat: points[0].lat, lng: points[0].lng } : null;
  return {
    slug,
    title,
    description,
    city,
    country,
    start,
    facts: tourFacts(tour),
    drawing: routeDrawing(walkOf(tour)),
    background: currentMapImage(tour) && `/${mapImagePath(slug)}`,
  };
}
