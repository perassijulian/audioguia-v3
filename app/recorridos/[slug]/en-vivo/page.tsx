import { notFound } from "next/navigation";
import { LiveTour } from "@/components/live/LiveTour";
import { liveTourVersion, toLiveTourData } from "@/lib/content/live-tour";
import { listVisibleTours, showDrafts } from "@/lib/content/visibility";

export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const tours = await listVisibleTours();
  return tours.map(({ slug }) => ({ slug }));
}

export default async function LiveTourPage({ params }: PageProps<"/recorridos/[slug]/en-vivo">) {
  const { slug } = await params;
  const tour = (await listVisibleTours()).find((visible) => visible.slug === slug);
  if (!tour) notFound();

  const data = toLiveTourData(tour, showDrafts());
  return <LiveTour {...data} version={liveTourVersion(data)} />;
}
