import { isInBenitoJuarez } from "@/lib/geo/validate-bj";

// Filtro "cerca de ti": el punto lo elige el usuario y viaja solo en la
// URL (?lat=&lng=&km=) — no se guarda en ningún lado.

export const RADIUS_OPTIONS_KM = [1, 2, 3, 5] as const;
const DEFAULT_KM = 2;

export type NearParams = { lat?: string; lng?: string; km?: string };

export type NearFilter =
  | { active: false; outside: boolean }
  | { active: true; lat: number; lng: number; km: number };

export function parseNear(params: NearParams): NearFilter {
  if (!params.lat || !params.lng) return { active: false, outside: false };
  const lat = Number(params.lat);
  const lng = Number(params.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { active: false, outside: false };
  }
  // El piloto vive dentro de BJ: un punto de fuera no filtra nada útil.
  if (!isInBenitoJuarez(lat, lng)) return { active: false, outside: true };

  const km = Number(params.km);
  const validKm = (RADIUS_OPTIONS_KM as readonly number[]).includes(km)
    ? km
    : DEFAULT_KM;
  return { active: true, lat, lng, km: validKm };
}

/** Argumentos para las funciones *_nearby de la migración 0008. */
export function nearRpcArgs(filter: NearFilter) {
  return filter.active
    ? { p_lat: filter.lat, p_lng: filter.lng, p_radius_m: filter.km * 1000 }
    : {};
}
