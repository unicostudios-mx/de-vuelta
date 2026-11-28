import "server-only";

import { publicEnv } from "@/lib/env";
import { getBenitoJuarezPolygon, isInBenitoJuarez } from "@/lib/geo/validate-bj";

// Caja que envuelve el polígono de BJ, calculada una vez. Mapbox la usa
// para no devolver una "Calle Uxmal" de otro estado.
const BJ_BBOX = (() => {
  const ring = getBenitoJuarezPolygon().geometry.coordinates[0];
  const lngs = ring.map((p) => p[0]);
  const lats = ring.map((p) => p[1]);
  return [
    Math.min(...lngs),
    Math.min(...lats),
    Math.max(...lngs),
    Math.max(...lats),
  ].join(",");
})();

/**
 * Convierte una referencia escrita ("Uxmal y Av. Universidad, Narvarte")
 * en coordenadas dentro de Benito Juárez. Es solo un punto de partida
 * para el moderador, que lo corrige en el mapa: si el resultado cae fuera
 * de BJ o algo falla, devuelve null y el moderador lo marca a mano.
 */
export async function geocodeInBenitoJuarez(
  query: string
): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = new URL("https://api.mapbox.com/search/geocode/v6/forward");
    url.searchParams.set("q", `${query}, Benito Juárez, Ciudad de México`);
    url.searchParams.set("bbox", BJ_BBOX);
    url.searchParams.set("country", "mx");
    url.searchParams.set("language", "es");
    url.searchParams.set("limit", "1");
    url.searchParams.set("access_token", publicEnv.mapboxToken);

    const res = await fetch(url);
    if (!res.ok) {
      console.error("[geocode] Mapbox respondió", res.status);
      return null;
    }
    const body = (await res.json()) as {
      features?: { geometry?: { coordinates?: [number, number] } }[];
    };
    const coords = body.features?.[0]?.geometry?.coordinates;
    if (!coords) return null;
    const [lng, lat] = coords;
    return isInBenitoJuarez(lat, lng) ? { lat, lng } : null;
  } catch (err) {
    console.error("[geocode] falló", err);
    return null;
  }
}
