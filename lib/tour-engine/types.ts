export type PointId = string;

export interface EnginePoint {
  id: PointId;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface PositionFix {
  lat: number;
  lng: number;
  accuracyM: number;
  timestampMs: number;
}
