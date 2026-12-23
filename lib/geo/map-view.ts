import { PILOT_ZONES, PRIMARY_ZONE } from "@/lib/geo/coverage";
import type { MapView } from "@/lib/geo/map-view-options";

type Point = { lat: number; lng: number };

/**
 * Encuadre inicial de un mapa de solo lectura. Si el usuario eligió un
 * punto "cerca de ti", ahí. Si algún pin cae en una zona piloto, la zona
 * principal (donde vive casi todo hoy). Si todos están en otra parte de
 * México, el mapa se ajusta a ellos para no abrir sobre un hueco.
 * Llamar desde el servidor: arrastra los polígonos de cobertura.
 */
export function initialMapView(pins: Point[], origin?: Point): MapView {
  if (origin) return { center: [origin.lng, origin.lat], zoom: 12.5 };
  const inPilot = pins.some((p) => PILOT_ZONES.some((z) => z.contains(p.lat, p.lng)));
  if (pins.length === 0 || inPilot) {
    return { center: PRIMARY_ZONE.center, zoom: 12.5 };
  }
  const lngs = pins.map((p) => p.lng);
  const lats = pins.map((p) => p.lat);
  return {
    bounds: [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
  };
}
