// Aparte de map-view.ts porque ese importa los polígonos (~128 kB sin
// comprimir) y estas opciones las usan los mapas en el navegador.

export type MapView =
  | { center: [number, number]; zoom: number }
  | { bounds: [[number, number], [number, number]] };

/** Opciones de mapboxgl.Map para un MapView. */
export function mapViewOptions(view: MapView) {
  return "bounds" in view
    ? { bounds: view.bounds, fitBoundsOptions: { padding: 48, maxZoom: 14 } }
    : { center: view.center, zoom: view.zoom };
}
