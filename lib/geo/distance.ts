export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_M = 6_371_008.8;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceM(a: LatLng, b: LatLng): number {
  const latA = toRadians(a.lat);
  const latB = toRadians(b.lat);
  const halfDeltaLat = toRadians(b.lat - a.lat) / 2;
  const halfDeltaLng = toRadians(b.lng - a.lng) / 2;

  const haversine =
    Math.sin(halfDeltaLat) ** 2 +
    Math.cos(latA) * Math.cos(latB) * Math.sin(halfDeltaLng) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(haversine)));
}
