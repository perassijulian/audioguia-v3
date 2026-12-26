import { notFound } from "next/navigation";
import { LiveTour } from "@/components/live/LiveTour";
import { listVisibleTours, showDrafts } from "@/lib/content/visibility";

export const dynamicParams = false;

export interface LiveTourData {
  slug: string;
  title: string;
  debug: boolean;
  points: {
    id: string;
    title: string;
    lat: number;
    lng: number;
    radiusM: number;
    audioSrc: string | null;
  }[];
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const tours = await listVisibleTours();
  return tours.map(({ slug }) => ({ slug }));
}

export default async function LiveTourPage({ params }: PageProps<"/recorridos/[slug]/en-vivo">) {
  const { slug } = await params;
  const tour = (await listVisibleTours()).find((visible) => visible.slug === slug);
  if (!tour) notFound();

  const data: LiveTourData = {
    slug,
    title: tour.title,
    debug: showDrafts(),
    points: tour.points.map(({ id, title, lat, lng, radiusM }) => ({
      id,
      title,
      lat,
      lng,
      radiusM,
      audioSrc: id in tour.audio ? `/${tour.audio[id].file}` : null,
    })),
  };

  return <LiveTour {...data} />;
}
