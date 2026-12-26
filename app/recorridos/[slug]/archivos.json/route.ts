import path from "node:path";
import { liveTourVersion, toLiveTourData } from "@/lib/content/live-tour";
import { listVisibleTours, showDrafts } from "@/lib/content/visibility";
import type { OfflineManifest } from "@/lib/offline/files";
import { listOfflineFiles } from "@/lib/offline/list-files";

// Written during `next build`, when the files of the page already exist. It does not work in
// development, where the service worker is not registered either.
export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const tours = await listVisibleTours();
  return tours.map(({ slug }) => ({ slug }));
}

export async function GET(
  _request: Request,
  { params }: RouteContext<"/recorridos/[slug]/archivos.json">,
): Promise<Response> {
  const { slug } = await params;
  const tour = (await listVisibleTours()).find((visible) => visible.slug === slug);
  if (!tour) return new Response(null, { status: 404 });

  const manifest: OfflineManifest = {
    version: liveTourVersion(toLiveTourData(tour, showDrafts())),
    files: await listOfflineFiles(tour, {
      // Without the comment, the bundler would take the whole build as input of this route.
      staticDir: path.join(/* turbopackIgnore: true */ process.cwd(), ".next/static"),
      publicDir: path.join(/* turbopackIgnore: true */ process.cwd(), "public"),
    }),
  };
  return Response.json(manifest);
}
