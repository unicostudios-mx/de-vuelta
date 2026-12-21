import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { point } from "@turf/helpers";
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
// Generado por scripts/prepare-geo.mjs (postinstall) desde data/mexico.geojson.
// Si este import falla, corre: npm install
import mexicoData from "./mexico-polygon.json";
import { getBenitoJuarezPolygon, isInBenitoJuarez } from "@/lib/geo/validate-bj";

// Cobertura de De Vuelta: todo México. Las "zonas piloto" son donde además
// hay operación activa (aliados, moderadores, push a todos los suscritos).
// Para sumar una zona nueva: su polígono en data/, una entrada en
// PILOT_ZONES y listo; el resto de la app pregunta aquí, no a BJ.

const mexicoPolygon = (mexicoData as FeatureCollection)
  .features[0] as Feature<MultiPolygon>;

function validCoords(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Invariante geográfico: toda coordenada que la app escribe en la base
 * debe caer en México. El polígono (Natural Earth 10m) trae un margen de
 * ~1 km para no rechazar playas, muelles ni la orilla de la frontera.
 */
export function isInMexico(lat: number, lng: number): boolean {
  if (!validCoords(lat, lng)) return false;
  return booleanPointInPolygon(point([lng, lat]), mexicoPolygon);
}

export const OUTSIDE_COVERAGE_ERROR = "La ubicación debe estar en México.";

export type PilotZone = {
  id: string;
  /** Nombre corto para textos: "Benito Juárez". */
  name: string;
  /** Nombre con contexto: "Alcaldía Benito Juárez, CDMX". */
  fullName: string;
  /** [lng, lat] para centrar mapas. */
  center: [number, number];
  contains: (lat: number, lng: number) => boolean;
  polygon: () => Feature<Polygon>;
};

export const PILOT_ZONES: PilotZone[] = [
  {
    id: "bj",
    name: "Benito Juárez",
    fullName: "Alcaldía Benito Juárez, CDMX",
    center: [-99.163, 19.372],
    contains: isInBenitoJuarez,
    polygon: getBenitoJuarezPolygon,
  },
];

/** Zona piloto principal: centro por defecto de los mapas. */
export const PRIMARY_ZONE = PILOT_ZONES[0];

/** Zona piloto que contiene el punto, o null si cae fuera de todas. */
export function pilotZoneFor(lat: number, lng: number): PilotZone | null {
  if (!validCoords(lat, lng)) return null;
  return PILOT_ZONES.find((z) => z.contains(lat, lng)) ?? null;
}

/**
 * Hasta dónde llega un caso de rescate: a los aliados a esta distancia
 * (push al reportarlo y lista en su panel). Con aliados en varias ciudades,
 * avisar a todos mandaría a un refugio de Guadalajara un perro herido en
 * la Narvarte.
 */
export const RESCUE_PARTNER_RADIUS_M = 15_000;

/** Distancia en metros entre dos puntos (haversine; basta para filtrar). */
export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * " en Benito Juárez" si el punto cae en una zona piloto; "" si no. Para
 * textos públicos ("Me perdí en …") sin inventar un lugar que no sabemos.
 */
export function placeSuffix(lat: number | null | undefined, lng: number | null | undefined): string {
  if (lat == null || lng == null) return "";
  const zone = pilotZoneFor(Number(lat), Number(lng));
  return zone ? ` en ${zone.name}` : "";
}
