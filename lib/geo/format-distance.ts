export function formatDistance(meters: number): string {
  const rounded = Math.round(meters / 10) * 10;
  if (rounded < 1000) return `${rounded} m`;
  return `${(rounded / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} km`;
}
