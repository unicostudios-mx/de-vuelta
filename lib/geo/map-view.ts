import { PILOT_ZONES, PRIMARY_ZONE } from "@/lib/geo/coverage";

type Point = { lat: number; lng: number };

export type MapView =
  | { center: [number, number]; zoom: number }
  | { bounds: [[number, number], [number, number]] };

/**
 * Encuadre inicial de un mapa de solo lectura. Si el usuario eligió un
 * punto "cerca de ti", ahí. Si algún pin cae en una zona piloto, la zona
 * principal (donde vive casi todo hoy). Si todos están en otra parte de
 * México, el mapa se ajusta a ellos para no abrir sobre un hueco.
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

/** Opciones de mapboxgl.Map para un MapView. */
export function mapViewOptions(view: MapView) {
  return "bounds" in view
    ? { bounds: view.bounds, fitBoundsOptions: { padding: 48, maxZoom: 14 } }
    : { center: view.center, zoom: view.zoom };
}
