import { z } from "zod";
import { visible } from "../content/visible";
import type { Vertex } from "../content/walking-route";
import type { LatLng } from "../geo/distance";

// https://routing.openstreetmap.de/about.html (consultada el 2026-12-27): un pedido por segundo como
// máximo, sin uso masivo, con un User-Agent válido, la atribución a la vista y un enlace para
// corregir el mapa.
const ENDPOINT = "https://routing.openstreetmap.de/routed-foot/route/v1/foot";
const USER_AGENT = "walking-tour-route/1.0";
const TIMEOUT_MS = 30_000;
/** Alrededor de un metro. */
const DECIMALS = 5;

const answerSchema = z.object({
  code: z.literal("Ok"),
  routes: z
    .array(
      z.object({
        legs: z.array(
          z.object({
            distance: z.number(),
            steps: z.array(
              z.object({
                geometry: z.object({ coordinates: z.array(z.tuple([z.number(), z.number()])) }),
              }),
            ),
          }),
        ),
      }),
    )
    .min(1),
});
const rejectionSchema = z.object({ code: z.string().max(40) });

export interface ServiceLeg {
  distanceM: number;
  path: Vertex[];
}

const round = (degrees: number) => Number(degrees.toFixed(DECIMALS));

function networkErrorCode(error: unknown): string {
  if (!(error instanceof Error)) return "sin detalle";
  const code = (error.cause as { code?: unknown } | undefined)?.code;
  return typeof code === "string" ? code : error.name;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Un tramo a pie entre cada parada y la siguiente, como los contesta el servicio: falta revisarlos. */
export async function fetchLegs(
  stops: readonly LatLng[],
  fetchFn: typeof fetch,
): Promise<ServiceLeg[]> {
  const coordinates = stops.map(({ lat, lng }) => `${lng},${lat}`).join(";");
  // El trazado se pide por paso: el de la ruta entera no dice dónde termina cada tramo.
  const url = `${ENDPOINT}/${coordinates}?overview=false&steps=true&geometries=geojson`;
  let status: number;
  let text: string;
  try {
    const response = await fetchFn(url, {
      headers: { "user-agent": USER_AGENT },
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    text = await response.text();
  } catch (error) {
    throw new Error(`no hubo respuesta del servicio de rutas (${networkErrorCode(error)})`);
  }

  const body = parseJson(text);
  const answer = answerSchema.safeParse(body);
  if (status !== 200 || !answer.success) {
    const rejection = rejectionSchema.safeParse(body);
    const code = rejection.success ? `, ${visible(rejection.data.code)}` : "";
    throw new Error(`el servicio de rutas no dio un camino (${status}${code})`);
  }
  const { legs } = answer.data.routes[0];
  if (legs.length !== stops.length - 1) {
    throw new Error(`el servicio de rutas dio ${legs.length} tramos en vez de ${stops.length - 1}`);
  }
  return legs.map(({ distance, steps }) => ({
    distanceM: Math.round(distance),
    path: steps
      .flatMap(({ geometry }) => geometry.coordinates)
      .map(([lng, lat]): Vertex => [round(lat), round(lng)])
      // Cada paso empieza donde termina el anterior.
      .filter((vertex, i, all) => i === 0 || String(vertex) !== String(all[i - 1])),
  }));
}
