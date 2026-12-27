import { z } from "zod";
import { VIEW, type Walk } from "../map/route-drawing";
import { sha256 } from "./fields";
import { hashOf } from "./hashes";
import { pathLines, type RoutedPoints } from "./walking-route";

export const MAP_FILE = "map.json";

/** The city around the walk. The walk itself is drawn on top by the page. */
export const mapImageSchema = z.strictObject({
  /** Hash of the walk that was framed: if it is not that one anymore, the image is stale. */
  madeWith: sha256,
  fileHash: sha256,
});

export type MapImage = z.output<typeof mapImageSchema>;

/** Inside `public/`. */
export const mapImagePath = (slug: string) => `images/${slug}/map.webp`;

/** What is drawn of a tour: the walking route or, without a current one, straight lines. */
export const walkOf = (tour: RoutedPoints): Walk => ({
  points: tour.points.map(({ lat, lng }) => ({ lat, lng })),
  lines: pathLines(tour),
});

// The view is part of it because the drawing has to match the image.
export const mapImageHash = (walk: Walk) => hashOf({ view: VIEW, ...walk });

interface WithMapImage extends RoutedPoints {
  mapImage: MapImage | null;
}

/** The saved image, or `null` if there is none or the walk changed. */
export const currentMapImage = ({ mapImage, ...walk }: WithMapImage): MapImage | null =>
  mapImage?.madeWith === mapImageHash(walkOf(walk)) ? mapImage : null;
